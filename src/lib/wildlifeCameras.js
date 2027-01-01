import { hasSupabaseConfig, supabase } from './supabase.js';

// Satt paused: true skjuler kameraet på webkamerasiden til det sender bilder igjen (des. 2026).
export const WILDLIFE_CAMERA_DEFINITIONS = [
  {
    id: 'modalen',
    name: 'Utsikt mot Såta',
    description: 'Utsikt mot Såta, oppdatert med et nytt bilde én gang i døgnet.',
    rotation: 1.5,
  },
  {
    id: 'byrkjefjell-cam000',
    name: 'Utsikt mot Byrkjefjell',
    description: 'Nytt fjellkamera mot Byrkjefjell. Stillbilder fra kameraet, ikke direktestrøm.',
    rotation: 0,
  },
  {
    id: 'moddalen',
    name: 'Møddalen mot Såta',
    description: 'Kamera i Møddalen med utsikt oppover mot Såta.',
    rotation: 0,
    paused: true,
  },
  {
    id: 'byrkjefjell',
    name: 'Kvamskogen mot Steinskvanndalen',
    description: 'Oversikt over Kvamskogen i retning Steinskvanndalen.',
    rotation: 0,
    paused: true,
  },
];

const receivedLabel = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Mottatt nylig';
  return `Oppdatert ${date.toLocaleDateString('no-NO', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Europe/Oslo',
  })} kl. ${date.toLocaleTimeString('no-NO', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Oslo' })}`;
};

export const loadWildlifeCameras = async (client = supabase) => {
  const cameras = new Map(WILDLIFE_CAMERA_DEFINITIONS.map((camera) => [
    camera.id,
    { ...camera, images: [] },
  ]));

  if (!client || (client === supabase && !hasSupabaseConfig)) return [...cameras.values()];

  // Hvert aktivt kamera får sin egen historikk, også når andre sender oftere.
  const responses = await Promise.all(WILDLIFE_CAMERA_DEFINITIONS.filter((camera) => !camera.paused).map((camera) => client
    .from('wildlife_camera_images')
    .select('id,camera_id,image_path,received_at')
    .eq('camera_id', camera.id)
    .order('received_at', { ascending: false })
    .limit(12)));
  const error = responses.find((response) => response.error)?.error;
  if (error) throw error;

  for (const image of responses.flatMap((response) => response.data || [])) {
    const camera = cameras.get(image.camera_id);
    if (!camera || camera.images.length >= 12) continue;

    const { data: publicUrl } = client.storage
      .from('wildlife-camera-images')
      .getPublicUrl(image.image_path);
    if (!publicUrl?.publicUrl) continue;

    camera.images.push({
      id: image.id,
      webp: publicUrl.publicUrl,
      avif: '',
      alt: `Bilde fra ${camera.name} på Kvamskogen`,
      received: receivedLabel(image.received_at),
      receivedAt: image.received_at,
    });
  }

  return [...cameras.values()];
};
