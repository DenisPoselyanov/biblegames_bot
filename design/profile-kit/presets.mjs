// Palette order: sky, horizon, light, distant ridge, near ridge, water.
// Cloak order: shadow, fabric, scarf and trim. These are art colors, independent of UI themes.
export const presets = [
  {
    id: 'dawn', title: 'Перший світанок', reward: 'Перший крок', motif: 'lantern',
    palette: ['#626bb1','#f8a193','#ffde9c','#aa7990','#51496e','#f9b790'],
    cloak: ['#793739','#bf5033','#ffe3a1'], rim: '#f3c285', stars: 7,
    pack: true,
  },
  {
    id: 'harbor', title: 'Бухта Йони', reward: 'Човен Йони', motif: 'boat',
    palette: ['#252c76','#9255bc','#ffaa90','#83538f','#29376c','#4c9db8'],
    cloak: ['#073457','#087f8e','#fbac51'], rim: '#6de4d5', stars: 55,
    boat: true, lantern: true,
  },
  {
    id: 'city', title: 'Місто під сяйвом', reward: 'Картограф', motif: 'compass',
    palette: ['#08113b','#193472','#5acbc9','#375495','#172a62','#247fa4'],
    cloak: ['#151856','#3546b4','#ffd37e'], rim: '#ffda7f', stars: 92,
    boat: true, lantern: true, compass: true, aurora: true, city: true,
  },
];
