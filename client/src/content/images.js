/**
 * Photography manifest: the single source of truth for every photograph in the interface and its credit.
 * Files live in client/public/assets/images/ (served locally, never hot-linked) in three widths:
 * <name>-640.jpg, <name>-960.jpg and <name>.jpg (1600 px). All are Wikimedia Commons photographs taken in
 * Bangladesh, used under the licence stated below; they were only resized and recompressed for the web.
 * The same credits are rendered on the public /credits page and listed in assets/images/CREDITS.md.
 *
 * If a file fails to load, <Photo> shows the designed field-pattern background instead.
 */
const BASE = '/assets/images';

const photo = (file, data) => ({
  src: `${BASE}/${file}.jpg`,
  srcSet: `${BASE}/${file}-640.jpg 640w, ${BASE}/${file}-960.jpg 960w, ${BASE}/${file}.jpg 1600w`,
  ...data,
});

export const IMAGES = {
  hero: photo('hero-rice-farmer', {
    alt: 'A farmer bending to plant rice seedlings in a flooded paddy field in Bangladesh',
    position: '70% 45%',
    title: 'Farmer working in a field, Bangladesh',
    author: 'Md.Alamgir kobir',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Farmer_working_in_a_field,_Bangladesh.jpg',
  }),
  riceHarvest: photo('rice-harvest', {
    alt: 'An elderly farmer harvesting ripe paddy by hand in a haor wetland in Sunamganj, Bangladesh',
    position: 'center 35%',
    title: 'Agriculture of Bangladesh 1 (harvesting paddy in a haor, Sunamganj)',
    author: 'Balaram Mahalder',
    licence: 'CC BY-SA 3.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/3.0/',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Agriculture_of_Bangladesh_1.jpg',
  }),
  vegetableFarm: photo('vegetable-farming', {
    alt: 'Aerial view of floating vegetable gardens and wooden boats on a river in Bangladesh',
    position: 'center',
    title: 'Floating vegetable farming 03',
    author: 'Azimronnie',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Floating_vegetable_farming_03.jpg',
  }),
  produce: photo('fresh-produce', {
    alt: 'A vegetable seller with tomatoes, eggplants, beans, cucumbers and cauliflower at a market stall in Bangladesh',
    position: 'center 60%',
    title: 'Vegetable Market of Bangladesh',
    author: 'Jubair1985',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Vegetable_Market_of_Bangladesh.jpg',
  }),
  sorting: photo('sorting-packaging', {
    alt: 'A farming family threshing freshly harvested paddy with a threshing machine in rural Bangladesh',
    position: 'center 40%',
    title: 'Automatic rice harvesting in Bangladesh',
    author: 'A.K.M Monjurul Hoque Topu',
    licence: 'CC BY 2.0',
    licenceUrl: 'https://creativecommons.org/licenses/by/2.0/',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Automatic_rice_harvesting_in_Bangladesh_(9231255667).jpg',
  }),
  transport: photo('transport', {
    alt: 'Aerial view of boats loaded with vegetables and fruit at a riverside floating market in Bangladesh',
    position: 'center',
    title: 'Floating Market Trade',
    author: 'Amdadphoto',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Floating_Market_Trade.jpg',
  }),
  market: photo('wholesale-market', {
    alt: 'Heaps of eggplants and pumpkins with traders at the Kawran Bazar wholesale market in Dhaka',
    position: 'center 60%',
    title: 'Kawran Bazar, Dhaka',
    author: 'Hiroki Ogawa',
    licence: 'CC BY 3.0',
    licenceUrl: 'https://creativecommons.org/licenses/by/3.0/',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Kawran_Bazar_Dhaka_Bangradesh_-_panoramio.jpg',
  }),
  landscape: photo('rural-landscape', {
    alt: 'Cyclists on a palmyra palm-lined path between rice fields in rural Bangladesh',
    position: 'center 55%',
    title: 'Bicyclists on a Palmyra Palm-Lined Path Amidst Rice Fields in Bangladesh',
    author: 'Ashikul Islam Anik',
    licence: 'CC BY 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Bicyclists_on_a_Palmyra_Palm-Lined_Path_Amidst_Rice_Fields_in_Bangladesh.jpg',
  }),
};

/** Photo shown on each role's dashboard welcome banner. */
export const ROLE_IMAGE = {
  FARMER: 'riceHarvest',
  DISTRIBUTOR: 'transport',
  RETAILER: 'market',
  ADMIN: 'landscape',
};
