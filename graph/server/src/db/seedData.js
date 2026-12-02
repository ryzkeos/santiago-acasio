// Deterministic demo data. Explicit ids so labels are S1-S8.
// Positions are real street locations on client/public/map.png (OSM export, ~10 km x 6 km, 100 units = 1 km).
export const sellers = [
  { id: 1, businessName: 'Panelhouse Comics', name: 'Ana Reyes', contact: '0917 100 0001', address: '5 Katipunan Ave, Blue Ridge, QC', x: 776, y: 110, autoConnect: 1, listings: [['Spider-Man #1', 250], ['X-Men #1', 280]] },
  { id: 2, businessName: 'Inkwell Books', name: 'Ben Cruz', contact: '0917 100 0002', address: '22 Aurora Blvd cor. Gilmore Ave, QC', x: 348, y: 218, autoConnect: 1, listings: [['Amazing Fantasy #15', 900], ['Hellboy #1', 320]] },
  { id: 3, businessName: 'Kapow Corner', name: 'Carla Lim', contact: '0917 100 0003', address: '8 Tomas Morato Ave cor. Kamuning Rd, QC', x: 353, y: 50, autoConnect: 1, listings: [['Sandman #1', 450], ['Spawn #1', 300]] },
  { id: 4, businessName: 'Gutter & Grid', name: 'Dan Santos', contact: '0917 100 0004', address: '41 Wilson St, Greenhills, San Juan', x: 455, y: 398, autoConnect: 1, listings: [['Spider-Man #1', 240], ['Hellboy #1', 300]] },
  { id: 5, businessName: 'Northside Variants', name: 'Ella Tan', contact: '0917 100 0005', address: '3 P. Tuazon Blvd, Cubao, QC', x: 568, y: 163, autoConnect: 1, listings: [['Batman #1', 420], ['Saga #1', 380]] },
  { id: 6, businessName: 'Speech Bubble Co.', name: 'Felix Go', contact: '0917 100 0006', address: '17 Ortigas Ave, Pasig', x: 740, y: 493, autoConnect: 1, listings: [['Saga #1', 350], ['Watchmen #1', 520]] },
  { id: 7, businessName: 'Longbox Lane', name: 'Gina Uy', contact: '0917 100 0007', address: '90 Connecticut St, Greenhills, San Juan', x: 580, y: 355, autoConnect: 1, listings: [['Batman #1', 300], ['Sandman #1', 430]] },
  // Inside Camp Aguinaldo, a gated military camp with no public road access: no edges, never auto-connected.
  { id: 8, businessName: 'Barracks Back Issues', name: 'Hugo Dela Paz', contact: '0917 100 0008', address: 'Camp Aguinaldo (gated military camp), QC', x: 640, y: 270, autoConnect: 0, listings: [['Saga #1', 360]] },
];

// Manually assigned road distances in km (driving distance, longer than the straight line).
export const edges = [
  { a: 1, b: 5, km: 2.6 }, // Katipunan -> Aurora Blvd -> Cubao
  { a: 1, b: 6, km: 4.8 }, // Katipunan / C-5 south to Ortigas Ave
  { a: 2, b: 3, km: 2.1 }, // Gilmore -> Tomas Morato
  { a: 2, b: 4, km: 2.7 }, // Gilmore -> Santolan Rd -> Greenhills
  { a: 2, b: 5, km: 2.6 }, // Aurora Blvd -> Cubao
  { a: 3, b: 5, km: 3.0 }, // Kamuning Rd -> EDSA -> Cubao
  { a: 4, b: 6, km: 4.6 }, // direct but winding around Wack Wack; S4 -> S7 -> S6 is 4.4
  { a: 4, b: 7, km: 1.7 }, // Greenhills
  { a: 5, b: 7, km: 2.3 }, // EDSA south from Cubao
  { a: 6, b: 7, km: 2.7 }, // Ortigas Ave
];

export const buyers = [
  { id: 1, name: 'Juan Dela Cruz', contact: '0918 222 3344', businessName: null, lookingFor1: 'Batman #1', lookingFor2: 'Saga #1', x: 230, y: 320 },
];
