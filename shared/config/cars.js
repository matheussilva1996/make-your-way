// Carros do jogo, vindos do need-4ever. Todos liberados e com a mesma física: a escolha é só pelo visual.
// fixedPaint: a pintura vem da textura do modelo e não recebe cor.
export const CARS = [
  { id: 'popular', name: 'Ka', color: 0xe5483b, style: 'ka' },
  { id: 'fusca', name: 'Fusca', color: 0x2f7f93, style: 'fusca' },
  { id: 'uno', name: 'Uno Turbo', color: 0xd3201f, style: 'uno' },
  { id: 'golf', name: 'Golf GTI', color: 0xf2f2f0, style: 'golf' },
  { id: 'sedan', name: 'Corolla', color: 0x2f7de1, style: 'corolla' },
  { id: 'c180', name: 'C180', color: 0x16181d, style: 'c180' },
  { id: 'delorean', name: 'DeLorean', color: 0xb4b8ba, style: 'delorean' },
  { id: 'pickup', name: 'F-150 Raptor', color: 0xf2a922, style: 'raptor' },
  { id: 'seal', name: 'BYD Seal', color: 0x5f8fa8, style: 'seal' },
  { id: 'eclipse', name: 'Eclipse Velozes', color: 0x5fbf2a, style: 'eclipse', fixedPaint: true },
  { id: 'gt', name: '911 Turbo', color: 0xb9c0c9, style: 'porsche' },
  { id: 'sport', name: 'Ford GT', color: 0x1f4fd8, style: 'fordgt' },
  { id: 'r34', name: 'Skyline GT-R R34', color: 0x2a4f9e, style: 'r34' },
  { id: 'r35', name: 'GT-R R35', color: 0xd9dcdf, style: 'r35' },
  { id: 'brian', name: 'Skyline do Brian', color: 0xc3c8cf, style: 'brian', fixedPaint: true },
  { id: 'f430', name: 'F430', color: 0xf2c40f, style: 'f430' },
  { id: 'super', name: 'F40', color: 0xc8102e, style: 'ferrari' },
  { id: 'mclaren', name: 'McLaren Spider', color: 0xff7a00, style: 'mclaren' },
  { id: 'veyron', name: 'Veyron', color: 0x1d3f8f, style: 'veyron' },
  { id: 'one', name: 'Koenigsegg One:1', color: 0xeef0f2, style: 'koenigsegg' },
  { id: 'f1', name: 'Ferrari F1', color: 0xd40000, style: 'f1', fixedPaint: true },
  { id: 'incredibile', name: 'Incredibile', color: 0x101114, style: 'incredibile', fixedPaint: true },
  { id: 'batmovel', name: 'Batmóvel', color: 0x050506, style: 'batmovel', fixedPaint: true },
];

export const findCar = (id) => CARS.find((car) => car.id === id) ?? CARS[0];

// Modelos 3D (public/models, créditos em CREDITS.md). length: comprimento no jogo (m). flip: o modelo olha para +z.
// paint: materiais que recebem a cor do carro. glass: vidros que o modelo traz como transparência comum.
export const MODELS = {
  ka: { url: '/models/ka-lod.glb', length: 4, flip: true, paint: /^Carro_Pintura$/ },
  golf: { url: '/models/golf-lod.glb', length: 4, flip: true, paint: /^vM_CarPaint_Max1$/ },
  c180: { url: '/models/c180-lod.glb', length: 4.7, flip: true, paint: /^Material_7$/ },
  corolla: { url: '/models/corolla-lod.glb', length: 4.6, flip: true, paint: /^main_paint/ },
  ferrari: { url: '/models/ferrari-lod.glb', length: 4.36, flip: true, paint: /Paint_Material/ },
  porsche: { url: '/models/porsche-lod.glb', length: 4.53, flip: false, paint: /^body_main$/ },
  fordgt: { url: '/models/fordgt-lod.glb', length: 4.64, flip: true, paint: /^Body$/ },
  r34: { url: '/models/r34-lod.glb', length: 4.6, flip: true, paint: /PaintTNR/ },
  r35: { url: '/models/r35-lod.glb', length: 4.71, flip: true, paint: /^r35_paint$/ },
  f430: { url: '/models/f430-lod.glb', length: 4.51, flip: true, paint: /mm_ext1$/ },
  veyron: { url: '/models/veyron-lod.glb', length: 4.46, flip: true, paint: /^BLUE_COL$/ },
  koenigsegg: { url: '/models/koenigsegg-lod.glb', length: 4.5, flip: true, paint: /^KOP_Body_Shd$/ },
  raptor: { url: '/models/raptor-lod.glb', length: 4.9, flip: false, paint: /^PANT_HUH/ },
  uno: { url: '/models/uno-lod.glb', length: 4, flip: false, paint: /^Carrosserie$/, glass: /^Vitre$/ },
  seal: { url: '/models/seal-lod.glb', length: 4.8, flip: true, paint: /^Car_Paint$/ },
  delorean: { url: '/models/delorean-lod.glb', length: 4.3, flip: true, paint: /1985Paint_Material1$/, glass: /1985Window_Material1$/ },
  mclaren: { url: '/models/mclaren-lod.glb', length: 4.55, flip: true, paint: /^Primary_Paint$/ },
  f1: { url: '/models/f1-lod.glb', length: 4.9, flip: true, paint: /$^/ },
  incredibile: { url: '/models/incredibile-lod.glb', length: 4.9, flip: true, paint: /$^/ },
  fusca: { url: '/models/fusca-lod.glb', length: 4.07, flip: false, paint: /^Pintura$/, glass: /^Vidro$/ },
  brian: { url: '/models/brian-lod.glb', length: 4.6, flip: true, paint: /$^/ },
  eclipse: { url: '/models/eclipse-lod.glb', length: 4.4, flip: true, paint: /$^/ },
  batmovel: { url: '/models/batmovel-lod.glb', length: 4.9, flip: true, paint: /$^/ },
};
