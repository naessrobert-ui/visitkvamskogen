-- Kun nytt offentlig kamera. Ingen omklassifisering av gamle testbilder.
alter policy "Offentlig lesing av fjellkamerabilder"
  on public.wildlife_camera_images
  using (camera_id in ('modalen', 'byrkjefjell', 'moddalen', 'byrkjefjell-cam000'));
