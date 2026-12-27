export const PRODUCT_CATEGORIES = [
  'purifiers',
  'dispensers',
  'pumps',
  'filters',
  'spare-parts',
];

// Images are public Unsplash images discovered from their corresponding photo pages.
// They are category-appropriate reference images for the assignment catalogue.
const IMAGE_LIBRARY = {
  purifiers: [
    'https://images.unsplash.com/photo-1657778752180-53adc732cf9e?auto=format&fit=crop&fm=jpg&ixlib=rb-4.1.0&q=80&w=700',
    'https://images.unsplash.com/photo-1669344319217-19810a5e3d3b?auto=format&fit=crop&fm=jpg&ixlib=rb-4.1.0&q=80&w=700',
    'https://images.unsplash.com/photo-1662647343354-5a03bbbd1d45?auto=format&fit=crop&fm=jpg&ixlib=rb-4.1.0&q=80&w=700',
    'https://images.unsplash.com/photo-1623986854909-279d5d194123?auto=format&fit=crop&fm=jpg&ixlib=rb-4.1.0&q=80&w=700',
    'https://images.unsplash.com/photo-1662647343432-a8710bfd6162?auto=format&fit=crop&fm=jpg&ixlib=rb-4.1.0&q=80&w=700',
  ],
  dispensers: [
    'https://images.unsplash.com/photo-1793173459316-61d54b76cff8?auto=format&fit=crop&fm=jpg&ixlib=rb-4.1.0&q=80&w=700',
    'https://images.unsplash.com/photo-1669344319217-19810a5e3d3b?auto=format&fit=crop&fm=jpg&ixlib=rb-4.1.0&q=80&w=700',
    'https://images.unsplash.com/photo-1623986854909-279d5d194123?auto=format&fit=crop&fm=jpg&ixlib=rb-4.1.0&q=80&w=700',
  ],
  pumps: [
    'https://images.unsplash.com/photo-1546199881-5bac5be1366e?auto=format&fit=crop&fm=jpg&ixlib=rb-4.1.0&q=80&w=700',
    'https://images.unsplash.com/photo-1622801185864-874be8248594?auto=format&fit=crop&fm=jpg&ixlib=rb-4.1.0&q=80&w=700',
  ],
  filters: [
    'https://images.unsplash.com/photo-1569373200232-5468a0cdc191?auto=format&fit=crop&fm=jpg&ixlib=rb-4.1.0&q=80&w=700',
    'https://images.unsplash.com/photo-1662647343354-5a03bbbd1d45?auto=format&fit=crop&fm=jpg&ixlib=rb-4.1.0&q=80&w=700',
  ],
  'spare-parts': [
    'https://images.unsplash.com/photo-1569373200232-5468a0cdc191?auto=format&fit=crop&fm=jpg&ixlib=rb-4.1.0&q=80&w=700',
    'https://images.unsplash.com/photo-1581244277943-fe4a9c777189?auto=format&fit=crop&fm=jpg&ixlib=rb-4.1.0&q=80&w=700',
  ],
};

const catalogSeed = [
  ['purifier-01', 'AquaShield RO + UV 8L', 'purifiers', 'RO + UV', '8 L', 12999, 'A compact wall-mount purifier with RO and UV stages for everyday family drinking water.', 0, true],
  ['purifier-02', 'PureFlow RO + UV + UF 10L', 'purifiers', 'RO + UV + UF', '10 L', 16999, 'Triple-stage purification with a large storage tank for medium-sized households.', 1, true],
  ['purifier-03', 'ClearSpring Alkaline RO 8L', 'purifiers', 'RO + Alkaline', '8 L', 18499, 'Adds an alkaline mineral stage after RO filtration for balanced-tasting drinking water.', 2, true],
  ['purifier-04', 'HydroGuard UV + UF 7L', 'purifiers', 'UV + UF', '7 L', 9999, 'A low-maintenance UV and UF purifier for treated municipal water supplies.', 3, true],
  ['purifier-05', 'MineralMax Copper RO 10L', 'purifiers', 'RO + Copper', '10 L', 19999, 'RO purification with copper enrichment and a spacious stainless-look storage tank.', 4, true],
  ['purifier-06', 'FreshLine RO + UV 12L', 'purifiers', 'RO + UV', '12 L', 21999, 'High-capacity purification for larger families with filter-life monitoring.', 0, true],
  ['purifier-07', 'EcoPure Gravity 16L', 'purifiers', 'Gravity + UF', '16 L', 6499, 'Electricity-free gravity filtration with a generous top-loading storage chamber.', 1, true],
  ['purifier-08', 'BlueSpring Smart RO 8L', 'purifiers', 'Smart RO + UV', '8 L', 23999, 'A connected purifier with filter alerts, leak protection, and multi-stage treatment.', 2, true],
  ['purifier-09', 'WellGuard Commercial RO 25L', 'purifiers', 'Commercial RO', '25 L', 42999, 'A durable higher-output RO system for small offices, clinics, and shops.', 3, false],
  ['purifier-10', 'OxyFresh Compact UV 6L', 'purifiers', 'UV + Carbon', '6 L', 7999, 'A slim UV purifier with carbon polishing for compact kitchens and rental homes.', 4, true],
  ['dispenser-01', 'HydraChill Floor Dispenser', 'dispensers', 'Hot + Cold', '20 L bottle', 11999, 'A floor-standing hot and cold dispenser with a child-safe hot-water switch.', 0, true],
  ['dispenser-02', 'AquaServe Counter Dispenser', 'dispensers', 'Room Temperature', '10 L bottle', 5499, 'A compact counter unit designed for offices, reception areas, and small kitchens.', 1, true],
  ['dispenser-03', 'CoolSpring Bottom Load Dispenser', 'dispensers', 'Hot + Cold', '20 L bottle', 16499, 'Bottom-loading bottle access keeps refills convenient and reduces lifting.', 2, true],
  ['dispenser-04', 'PurePoint Stainless Dispenser', 'dispensers', 'Hot + Cold', '20 L bottle', 14999, 'A stainless-finish dispenser with separate hot, cold, and ambient outlets.', 0, true],
  ['dispenser-05', 'OfficeFlow Bottle Dispenser', 'dispensers', 'Cold + Ambient', '20 L bottle', 10499, 'Reliable chilled and ambient dispensing for shared office hydration points.', 1, true],
  ['dispenser-06', 'HomeSip Tabletop Dispenser', 'dispensers', 'Ambient', '5 L bottle', 3299, 'A lightweight tabletop dispenser for bedrooms, study rooms, and compact homes.', 2, true],
  ['dispenser-07', 'ThermoServe Hot Water Unit', 'dispensers', 'Hot Water', '8 L tank', 8999, 'An insulated hot-water dispenser for tea stations and controlled hot-water access.', 0, true],
  ['dispenser-08', 'FamilyFlow Bottom Load', 'dispensers', 'Hot + Cold', '20 L bottle', 17999, 'A family-size bottom-load unit with a quiet compressor and wide drip tray.', 1, true],
  ['dispenser-09', 'ClinicPure Touch Dispenser', 'dispensers', 'Cold + Ambient', '20 L bottle', 18999, 'Touch-friendly dispensing with a sturdy cabinet for clinics and professional spaces.', 2, false],
  ['dispenser-10', 'TravelFlow Portable Dispenser', 'dispensers', 'USB Pump', '10 L bottle', 1899, 'A rechargeable bottle-top pump for temporary kitchens, events, and travel.', 0, true],
  ['pump-01', 'AquaLift Booster Pump 100W', 'pumps', 'Booster Pump', '100 W', 3499, 'A compact booster pump that improves RO inlet pressure in low-pressure homes.', 0, true],
  ['pump-02', 'FlowForce RO Pump 24V', 'pumps', 'RO Pump', '24 V', 2799, 'A replacement 24-volt pump designed for common domestic RO systems.', 1, true],
  ['pump-03', 'DeepWell Transfer Pump', 'pumps', 'Transfer Pump', '0.5 HP', 8999, 'A corrosion-resistant transfer pump for moving clean water between storage tanks.', 0, true],
  ['pump-04', 'QuietBoost Inline Pump', 'pumps', 'Inline Pump', '80 W', 4199, 'Low-noise inline pressure assistance for purifier and dispenser installations.', 1, true],
  ['pump-05', 'TankMate Auto Pump', 'pumps', 'Automatic Pump', '120 W', 4999, 'An automatic pump with dry-run protection for overhead and underground tanks.', 0, true],
  ['pump-06', 'MiniFlow Filter Pump', 'pumps', 'Filter Pump', '60 W', 2399, 'A small circulation pump for countertop filters and compact treatment systems.', 1, true],
  ['pump-07', 'HydroPress High-Pressure Pump', 'pumps', 'High Pressure', '150 W', 5599, 'High-pressure assistance for demanding RO installations and long pipe runs.', 0, false],
  ['pump-08', 'WellGuard Submersible Pump', 'pumps', 'Submersible Pump', '0.75 HP', 10999, 'A submersible pump for clean-water transfer from tanks and shallow wells.', 1, true],
  ['pump-09', 'OfficePure Circulation Pump', 'pumps', 'Circulation Pump', '90 W', 3799, 'Steady circulation support for office purification and storage systems.', 0, true],
  ['pump-10', 'EcoLift Energy Saver Pump', 'pumps', 'Booster Pump', '70 W', 3199, 'An energy-efficient booster pump for compact domestic purifier installations.', 1, true],
  ['filter-01', 'SedimentGuard 10-inch Filter', 'filters', 'Sediment Filter', '10 inch', 399, 'A melt-blown sediment cartridge that captures sand, rust, and suspended particles.', 0, true],
  ['filter-02', 'CarbonShield CTO Cartridge', 'filters', 'Carbon Block', '10 inch', 599, 'A carbon block cartridge that reduces chlorine, odour, and unpleasant taste.', 1, true],
  ['filter-03', 'AquaMesh PP Cartridge', 'filters', 'PP Spun', '20 micron', 299, 'A fine polypropylene cartridge for the first stage of multi-filter systems.', 0, true],
  ['filter-04', 'MineralBalance Cartridge', 'filters', 'Mineraliser', '10 inch', 899, 'A mineralising cartridge that adds a balanced finish after RO treatment.', 1, true],
  ['filter-05', 'AlkalinePlus Inline Filter', 'filters', 'Alkaline Filter', '12 inch', 1099, 'An inline alkaline filter for refreshing taste and post-filtration mineral support.', 0, true],
  ['filter-06', 'TasteCare Granular Carbon', 'filters', 'GAC Filter', '10 inch', 499, 'Granular activated carbon media for taste, odour, and organic impurity reduction.', 1, true],
  ['filter-07', 'IronGuard Pre-Filter', 'filters', 'Iron Reduction', '10 inch', 1299, 'A pre-filter cartridge intended for households managing iron-rich incoming water.', 0, false],
  ['filter-08', 'ROProtect Membrane Filter', 'filters', 'RO Membrane', '80 GPD', 1599, 'An 80 GPD reverse-osmosis membrane for compatible domestic purifier housings.', 1, true],
  ['filter-09', 'UVShield Replacement Lamp', 'filters', 'UV Lamp', '11 W', 1399, 'A replacement UV lamp for compatible purifier chambers and ballast assemblies.', 0, true],
  ['filter-10', 'FilterFresh Combo Pack', 'filters', 'Three-Stage Kit', '10 inch', 1199, 'A practical sediment, carbon, and polishing filter replacement bundle.', 1, true],
  ['spare-01', 'RO Flow Restrictor 300ml', 'spare-parts', 'Flow Restrictor', '300 ml', 249, 'A replacement flow restrictor for maintaining the correct domestic RO waste ratio.', 0, true],
  ['spare-02', 'Food-Grade RO Tubing 5m', 'spare-parts', 'Tubing', '5 metres', 349, 'Food-grade tubing for clean-water connections, drain lines, and purifier servicing.', 1, true],
  ['spare-03', 'Universal Filter Housing', 'spare-parts', 'Housing', '10 inch', 799, 'A replacement housing compatible with standard 10-inch sediment and carbon cartridges.', 0, true],
  ['spare-04', 'Chrome Purifier Faucet', 'spare-parts', 'Faucet', 'Standard', 699, 'A chrome dispensing faucet for countertop and under-sink purifier installations.', 1, true],
  ['spare-05', 'RO Solenoid Valve 24V', 'spare-parts', 'Solenoid Valve', '24 V', 649, 'A 24-volt inlet solenoid valve for compatible domestic reverse-osmosis systems.', 0, true],
  ['spare-06', 'LeakGuard Float Switch', 'spare-parts', 'Float Switch', 'Universal', 499, 'A replacement float switch for tank-level control and overflow protection.', 1, true],
  ['spare-07', 'Membrane Housing Cap', 'spare-parts', 'Housing Cap', 'Standard', 399, 'A replacement end cap for standard domestic RO membrane housings.', 0, true],
  ['spare-08', 'TDS Adjuster Valve', 'spare-parts', 'TDS Valve', 'Standard', 299, 'A small adjustment valve for compatible TDS control and blending assemblies.', 1, true],
  ['spare-09', 'Power Adapter 24V 1.5A', 'spare-parts', 'Power Adapter', '24 V', 899, 'A replacement regulated adapter for compatible purifier control boards and pumps.', 0, false],
  ['spare-10', 'Service Connector Pack', 'spare-parts', 'Connector Kit', '1/4 inch', 449, 'A handy set of push-fit connectors for common purifier installation and service work.', 1, true],
];

export const PRODUCTS = catalogSeed.map(([id, name, category, type, capacity, price, description, imageIndex, available]) => ({
  id,
  name,
  category,
  type,
  capacity,
  warranty: category === 'spare-parts' || category === 'filters' ? '6 month warranty' : '1 year warranty',
  price,
  image: IMAGE_LIBRARY[category][imageIndex % IMAGE_LIBRARY[category].length],
  description,
  available,
  availability: available ? 'In stock' : 'Out of stock',
  active: available,
}));

export function filterProducts(products, search = '', category = 'all') {
  const normalizedSearch = search.trim().toLowerCase();
  const normalizedCategory = category.toLowerCase();
  return products.filter((product) => {
    const matchesCategory = normalizedCategory === 'all' || product.category === normalizedCategory;
    const searchable = `${product.name} ${product.category} ${product.type} ${product.capacity} ${product.description}`.toLowerCase();
    return matchesCategory && (!normalizedSearch || searchable.includes(normalizedSearch));
  });
}
