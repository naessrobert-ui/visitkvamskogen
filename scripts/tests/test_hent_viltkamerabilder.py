import importlib.util
import unittest
import os
import hashlib
from unittest.mock import patch
from email.message import EmailMessage
from pathlib import Path


SCRIPT_PATH = Path(__file__).resolve().parents[1] / "hent-viltkamerabilder.py"
SPEC = importlib.util.spec_from_file_location("hent_viltkamerabilder", SCRIPT_PATH)
MODULE = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(MODULE)


JPEG_CONTENT = b"\xff\xd8\xff\xe0jpeg-data"
PNG_CONTENT = b"\x89PNG\r\n\x1a\npng-data"
WEBP_CONTENT = b"RIFF\x08\x00\x00\x00WEBPwebp-data"


def message_with_attachment(content, filename, maintype="application", subtype="octet-stream"):
    message = EmailMessage()
    message.set_content("Kamerabilde")
    message.add_attachment(content, maintype=maintype, subtype=subtype, filename=filename)
    return message


class RecordingSupabase:
    def __init__(self, existing_image=None):
        self.uploads = []
        self.metadata = []
        self.existing_image = existing_image
        self.camera_updates = []

    def processed_image(self, message_id, attachment_index):
        return self.existing_image

    def update_camera_id(self, image_id, camera_id, received_at=None):
        self.camera_updates.append((image_id, camera_id) if received_at is None else (image_id, camera_id, received_at))

    def upload(self, path, content, mime_type):
        self.uploads.append((path, content, mime_type))

    def insert_metadata(self, metadata):
        self.metadata.append(metadata)

    def remove_upload(self, path):
        raise AssertionError(f"Uventet sletting av {path}")


class ImagePartsTests(unittest.TestCase):
    def test_accepts_supported_images_sent_as_octet_stream(self):
        cases = (
            (JPEG_CONTENT, "SYDR0131.JPG", "image/jpeg"),
            (PNG_CONTENT, "kamera.PNG", "image/png"),
            (WEBP_CONTENT, "kamera.webp", "image/webp"),
        )

        for content, filename, expected_type in cases:
            with self.subTest(filename=filename):
                parts = list(MODULE.image_parts(message_with_attachment(content, filename)))

                self.assertEqual(len(parts), 1)
                self.assertEqual(parts[0][1], content)
                self.assertEqual(parts[0][2], expected_type)

    def test_rejects_octet_stream_with_wrong_signature(self):
        message = message_with_attachment(b"not-a-jpeg", "kamera.jpg")

        self.assertEqual(list(MODULE.image_parts(message)), [])

    def test_rejects_octet_stream_without_image_suffix(self):
        message = message_with_attachment(JPEG_CONTENT, "kamera.bin")

        self.assertEqual(list(MODULE.image_parts(message)), [])

    def test_keeps_standard_image_mime_type(self):
        message = message_with_attachment(JPEG_CONTENT, "kamera.jpg", "image", "jpeg")

        parts = list(MODULE.image_parts(message))

        self.assertEqual(len(parts), 1)
        self.assertEqual(parts[0][2], "image/jpeg")


class ProcessMessageTests(unittest.TestCase):
    def test_recognizes_getpic_camera_from_sydr_subject(self):
        message = message_with_attachment(JPEG_CONTENT, "SYDR0131.JPG")
        message["Subject"] = "SYDR0131.JPG"
        message["Date"] = "Sat, 01 Aug 2026 21:18:51 +0200"
        message["Message-ID"] = "<camera-message@example.com>"
        supabase = RecordingSupabase()

        uploaded, reclassified = MODULE.process_message(supabase, message.as_bytes())

        self.assertEqual(uploaded, 1)
        self.assertEqual(reclassified, 0)
        self.assertEqual(len(supabase.uploads), 1)
        path, content, mime_type = supabase.uploads[0]
        self.assertRegex(path, r"^modalen/2026/08/20260801T191851Z-[a-f0-9]{12}-0\.jpg$")
        self.assertEqual(content, JPEG_CONTENT)
        self.assertEqual(mime_type, "image/jpeg")
        self.assertEqual(supabase.metadata[0]["filename"], "SYDR0131.JPG")
        self.assertEqual(supabase.metadata[0]["mime_type"], "image/jpeg")

    def test_uses_sender_name_to_separate_the_three_cameras(self):
        cases = (
            ("Viltkamera <camera@example.com>", "modalen"),
            ("getpic <camera@example.com>", "modalen"),
            ("Viltkamera2 <camera@example.com>", "byrkjefjell"),
            ("suntekcam <camera@example.com>", "moddalen"),
            ("camera@example.com", None),
        )

        for sender, expected in cases:
            with self.subTest(sender=sender):
                self.assertEqual(MODULE.camera_id_from_sender(sender), expected)

    def test_cam004_is_recognized_without_sender_name(self):
        self.assertEqual(MODULE.camera_id_from_subject("CAM004_2026_11_01_10_49_10"), "moddalen")
        self.assertIsNone(MODULE.camera_id_from_subject("CAM002_2026_11_01_10_51_56"))

    def test_new_camera_import_and_backfill_do_not_mix_with_existing_cameras(self):
        message = message_with_attachment(JPEG_CONTENT, "PICT_20261101_104910.jpg", "image", "jpeg")
        message["From"] = "suntekcam <camera@example.com>"
        message["Subject"] = "CAM004_2026_11_01_10_49_10"
        message["Date"] = "Sun, 01 Nov 2026 10:49:10 +0100"
        message["Message-ID"] = "<cam004@example.com>"
        fresh = RecordingSupabase()
        self.assertEqual(MODULE.process_message(fresh, message.as_bytes()), (1, 0))
        self.assertEqual(fresh.metadata[0]["camera_id"], "moddalen")

        for old_camera, expected in (("kamera-01", [("image-4", "moddalen")]), ("byrkjefjell", [("image-4", "moddalen")]), ("moddalen", [])):
            with self.subTest(old_camera=old_camera):
                database = RecordingSupabase({"id": "image-4", "camera_id": old_camera})
                MODULE.process_message(database, message.as_bytes(), reclassify_since=MODULE.datetime(2026, 11, 1, tzinfo=MODULE.timezone.utc))
                self.assertEqual(database.camera_updates, expected)
                self.assertEqual(database.uploads, [])

        message.replace_header("From", "viltkamera2 <camera@example.com>")
        message.replace_header("Subject", "CAM002_2026_11_01_10_51_56")
        other = RecordingSupabase()
        MODULE.process_message(other, message.as_bytes())
        self.assertEqual(other.metadata[0]["camera_id"], "byrkjefjell")

    @patch.object(MODULE, "CAM000_FIRST_SHA256", hashlib.sha256(JPEG_CONTENT).hexdigest())
    @patch.dict(os.environ, {"WILDLIFE_BYRKJEFJELL_DEVICE_ID": "CAM000", "WILDLIFE_BYRKJEFJELL_ENABLE_SINCE": "2027-01-01T06:00:00+00:00"})
    def test_cam000_accepts_only_verified_new_frames_and_uses_imap_receipt(self):
        filename = "VKUP2027-0101-081216_000147.JPG"
        subject = filename
        received = MODULE.datetime(2027, 1, 1, 6, 12, tzinfo=MODULE.timezone.utc)
        for name, message_subject, sender, body, content, matches in (
            (filename, subject, MODULE.CAM000_SENDER, "CamID:CAM000\nBattery:49%\nMode:Timelapse", JPEG_CONTENT, True),
            ("VKUP2027-0101-101216_000148.JPG", "VKUP2027-0101-101216_000148.JPG", MODULE.CAM000_SENDER, "CamID:CAM000", JPEG_CONTENT, True),
            ("VKUP2026-1231-124536_000143.JPG", "VKUP2026-1231-124536_000143.JPG", MODULE.CAM000_SENDER, "CamID:CAM000", JPEG_CONTENT, False),
            ("VKUP2027-0101-010940_000146.JPG", "VKUP2027-0101-010940_000146.JPG", MODULE.CAM000_SENDER, "CamID:CAM000", JPEG_CONTENT, False),
            (filename, subject, "unverified@example.com", "CamID:CAM000", JPEG_CONTENT, False),
            (filename, subject, MODULE.CAM000_SENDER, "CamID:CAM004", JPEG_CONTENT, False),
            ("unrelated.JPG", subject, MODULE.CAM000_SENDER, "CamID:CAM000", JPEG_CONTENT, False),
            (filename, "Fwd: " + subject, MODULE.CAM000_SENDER, "CamID:CAM000", JPEG_CONTENT, False),
            (filename, subject, MODULE.CAM000_SENDER, "CamID:CAM000", b"not-a-jpeg", False),
        ):
            with self.subTest(name=name, subject=message_subject, body=body):
                message = EmailMessage()
                message.set_content(body)
                message["Subject"] = message_subject
                message["From"] = sender
                message["Date"] = "Fri, 01 Jan 2027 08:12:16 +0800"
                message["Received"] = "from camera by smtp.gmail.com with ESMTPSA; Fri, 01 Jan 2027 06:12:00 +0000"
                message.add_attachment(content, maintype="image", subtype="jpeg", filename=name)
                fresh = RecordingSupabase()
                MODULE.process_message(fresh, message.as_bytes(), imap_time=received)
                self.assertEqual(fresh.metadata[0]["camera_id"], MODULE.CAM000_ID if matches else "kamera-01")
                backfill = RecordingSupabase({"id": "one", "camera_id": "kamera-01"})
                MODULE.process_message(backfill, message.as_bytes(), imap_time=received, only_cam000=True)
                self.assertEqual(backfill.camera_updates, [("one", MODULE.CAM000_ID, received)] if matches else [])
                self.assertEqual(backfill.uploads, [])
                if matches:
                    self.assertEqual(fresh.metadata[0]["received_at"], received.isoformat())
                    other_camera = RecordingSupabase({"id": "old", "camera_id": "byrkjefjell"})
                    MODULE.process_message(other_camera, message.as_bytes(), only_cam000=True)
                    self.assertEqual(other_camera.camera_updates, [])

    @patch.object(MODULE, "CAM000_FIRST_SHA256", hashlib.sha256(JPEG_CONTENT).hexdigest())
    def test_gmail_smtp_received_timestamp_preferred_to_camera_clock_and_internaldate(self):
        message = EmailMessage()
        message["From"] = MODULE.CAM000_SENDER
        message["Subject"] = "VKUP2027-0101-081216_000147.JPG"
        message["Date"] = "Fri, 01 Jan 2027 08:12:34 +0800"
        message["Received"] = "from camera by smtp.gmail.com with ESMTPSA; Thu, 31 Dec 2026 22:12:37 -0800 (PST)"
        message.set_content("CamID:CAM000")
        message.add_attachment(JPEG_CONTENT, maintype="image", subtype="jpeg", filename=message["Subject"])
        wrong_internaldate = MODULE.datetime(2027, 1, 1, 0, 12, 34, tzinfo=MODULE.timezone.utc)
        fresh = RecordingSupabase()
        MODULE.process_message(fresh, message.as_bytes(), imap_time=wrong_internaldate)
        self.assertEqual(fresh.metadata[0]["received_at"], "2027-01-01T06:12:37+00:00")

    @patch.dict(os.environ, {"WILDLIFE_BYRKJEFJELL_DEVICE_ID": "", "WILDLIFE_BYRKJEFJELL_ENABLE_SINCE": ""})
    def test_future_requires_unique_device_or_explicit_optin(self):
        message = EmailMessage()
        message["From"] = MODULE.CAM000_SENDER
        message["Subject"] = "VKUP2027-0101-101216_000148.JPG"
        message["Received"] = "from camera by smtp.gmail.com with ESMTPSA; Fri, 01 Jan 2027 08:12:37 +0000"
        message.set_content("CamID:CAM000")
        self.assertFalse(MODULE.cam000_message(message, message["Subject"]))
        with patch.dict(os.environ, {"WILDLIFE_BYRKJEFJELL_DEVICE_ID": "BYRKJE", "WILDLIFE_BYRKJEFJELL_ENABLE_SINCE": "2027-01-01T08:00:00Z"}):
            self.assertFalse(MODULE.cam000_message(message, message["Subject"]))
            message.set_content("CamID:BYRKJE")
            self.assertTrue(MODULE.cam000_message(message, message["Subject"]))
        with patch.dict(os.environ, {"WILDLIFE_BYRKJEFJELL_DEVICE_ID": "BYRKJE", "WILDLIFE_BYRKJEFJELL_ENABLE_SINCE": "2027-01-01T09:00:00Z"}):
            self.assertFalse(MODULE.cam000_message(message, message["Subject"]))

    def test_imap_receipt_timestamp(self):
        response = [(b'5 (UID 149 INTERNALDATE "01-Jan-2027 07:12:34 +0100" RFC822 {100}', b'message')]
        self.assertEqual(MODULE.imap_received_at(response), MODULE.datetime(2027, 1, 1, 6, 12, 34, tzinfo=MODULE.timezone.utc))

    def test_reclassifies_recent_processed_image_from_sender(self):
        message = message_with_attachment(JPEG_CONTENT, "PICT_20260830_1956.jpg", "image", "jpeg")
        message["From"] = "Viltkamera <camera@example.com>"
        message["Date"] = "Sun, 30 Aug 2026 19:57:20 +0200"
        message["Message-ID"] = "<existing-camera-message@example.com>"
        supabase = RecordingSupabase({"id": "image-1", "camera_id": "kamera-01"})

        uploaded, reclassified = MODULE.process_message(
            supabase,
            message.as_bytes(),
            reclassify_since=MODULE.datetime(2026, 8, 30, tzinfo=MODULE.timezone.utc),
        )

        self.assertEqual(uploaded, 0)
        self.assertEqual(reclassified, 1)
        self.assertEqual(supabase.camera_updates, [("image-1", "modalen")])


if __name__ == "__main__":
    unittest.main()
