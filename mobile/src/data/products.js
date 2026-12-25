const names = ['AquaPure', 'CrystalFlow', 'HydroShield', 'PureMax', 'ClearDrop', 'BlueSpring', 'OxyFresh', 'WellGuard', 'AquaNova', 'FreshLine'];
const types = ['RO + UV', 'RO + UV + UF', 'UV + UF', 'RO + Alkaline'];
export const PRODUCTS = Array.from({ length: 50 }, (_, index) => ({
  id: `califnco-${index + 1}`,
  name: `${names[index % names.length]} ${index + 1}`,
  type: types[index % types.length],
  capacity: `${7 + (index % 5)} L`,
  warranty: `${1 + (index % 3)} year warranty`,
  price: 8999 + index * 375,
  image: `https://images.unsplash.com/photo-1581244277943-fe4a9c777189?auto=format&fit=crop&w=700&q=80&sig=${index}`,
  description: 'A dependable household purifier with multi-stage filtration, filter-life monitoring, and a compact wall-mountable design.',
}));
