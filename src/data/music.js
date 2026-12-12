// Música de JAM JDK (Jeremías Mendoza) · datos tomados de https://linktr.ee/JAMJDK

export const ARTIST = {
  name: 'JAM JDK',
  tagline: 'Productor musical · San Luis, Argentina',
  linktree: 'https://linktr.ee/JAMJDK',
  spotifyArtist: 'https://open.spotify.com/artist/53RK0yZgDdgDXx5qvBZwVc',
  instagram: 'https://instagram.com/jeremendoza01',
  x: 'https://x.com/jeremendoza01',
};

const cover = (kind, id) => `./assets/music/${kind}-${id}.jpg`;
const item = (kind, id, title) => ({
  id,
  kind,
  title,
  cover: cover(kind, id),
  url: `https://open.spotify.com/${kind}/${id}`,
  embed: `https://open.spotify.com/embed/${kind}/${id}?utm_source=generator&theme=0`,
});

export const ALBUMS = [
  item('album', '0mWiSm9Da9MLnRkzOdUdbw', 'Voxelaria'),
  item('album', '75Ml68k2B28FgEqz5dPOeF', 'olumchie'),
  item('album', '4u3rSRbs5zgq8fxs2KmI37', 'Lost Mind'),
  item('album', '2UGkPPSfHUsDTi8R9AbRRX', "It's Magic"),
  item('album', '1D3Tn0YPcw1sV9WICEtLBE', "Odyssey's Echo"),
  item('album', '0A3Z2Og4cndrfSbfZ5JQgt', 'Wanderlost'),
];

export const SINGLES = [
  item('track', '33IsfwhjwjGTSwU9v1MfJZ', 'Restored Pulse'),
  item('track', '2qREEcEUDhsMy0KwHKb1M2', 'Desconexion'),
  item('track', '4sZ4va8XGxC4zW0ZQ7p42A', 'Elevate'),
  item('track', '4Ckqjj3KgCDY85epSVsbI9', 'The Secret Garden'),
  item('track', '3HsCyX2ecbra4fWyvKejLt', 'Little Sprinfield'),
  item('track', '6877OYzbS45jJSjzHkK9Ze', 'Bliss Point'),
  item('track', '5urPzzENnjGwvbGQpKeNn2', 'Lost Mind'),
  item('track', '08IkuklhYQ0RwyFnSg89vi', 'Depths'),
  item('track', '0tohjMBu6bR5UCbFYhtYbV', 'Abstract'),
  item('track', '2desiyX7N5LjP62ziakkfM', 'Everalsting'),
];

// Portadas de discos usadas en el Estudio 3D (texturas)
export const ROOM_COVERS = {
  voxelaria: ALBUMS[0].cover,
  olumchie: ALBUMS[1].cover,
  lostmind: ALBUMS[2].cover,
  magic: ALBUMS[3].cover,
  odyssey: ALBUMS[4].cover,
  wander: ALBUMS[5].cover,
};
