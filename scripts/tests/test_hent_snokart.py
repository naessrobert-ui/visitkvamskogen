import datetime as dt
import importlib.util
import json
import unittest
from pathlib import Path

spec=importlib.util.spec_from_file_location("snokart",Path(__file__).resolve().parents[1]/"hent-snokart.py")
s=importlib.util.module_from_spec(spec);spec.loader.exec_module(s)
class TestSnow(unittest.TestCase):
    def setUp(self):
        self.now=dt.datetime(2027,1,1,8,tzinfo=dt.timezone.utc)
        self.raw={"frost_id":"SN50310","moh":500,"malt_cm":33,"malt_tid":"2026-12-31T09:00:00+00:00"}
        self.j={"Theme":"sd","Unit":"cm","TimeResolution":1440,"X":3500,"Y":6731500,"StartDate":"25.12.2026 06:00:00","EndDate":"09.01.2027 06:00:00","Data":[0,65535]+[33]*14,"NoDataValue":65535,"Altitude":743}
    def test_snapshot(self):
        self.assertEqual(s.validate_snapshot(json.loads(s.OUT.read_text())),208)
    def test_observation(self):
        x=s.observation(self.raw,self.now)
        self.assertEqual(x["cm"],33)
        self.assertEqual(x["localLabel"],"31. desember kl. 10.00")
    def test_zero(self):
        self.assertEqual(s.observation(dict(self.raw,malt_cm=0),self.now)["cm"],0)
    def test_missing(self):
        self.assertIsNone(s.observation(dict(self.raw,malt_cm=None),self.now))
    def test_wrong_station(self):
        self.assertIsNone(s.observation(dict(self.raw,frost_id="SN00000"),self.now))
    def test_future_observation(self):
        self.assertIsNone(s.observation(dict(self.raw,malt_tid="2027-01-02T00:00:00Z"),self.now))
    def test_missing_value(self):
        a,v=s.validate_series(self.j,3000,6731000,"sd",dt.date(2026,12,25),dt.date(2027,1,9))
        self.assertEqual(a,743); self.assertEqual(v[:2],[0,None])
    def test_wrong_cell(self):
        with self.assertRaises(ValueError):s.validate_series(self.j,4000,6731000,"sd",dt.date(2026,12,25),dt.date(2027,1,9))
    def test_wrong_date(self):
        with self.assertRaises(ValueError):s.validate_series(self.j,3000,6731000,"sd",dt.date(2026,12,26),dt.date(2027,1,9))
if __name__=="__main__": unittest.main()
