const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { applicationDefault, initializeApp } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');

function getArgument(name) {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

async function main() {
  const projectId = getArgument('project');
  if (!projectId) throw new Error('Usage: node scripts/seed-products.js --project <firebase-project-id>');

  initializeApp({ credential: applicationDefault(), projectId });
  const catalogPath = path.resolve(__dirname, '../../mobile/src/data/products.js');
  const { PRODUCTS } = await import(pathToFileURL(catalogPath).href);
  const db = getFirestore();
  const batch = db.batch();

  for (const product of PRODUCTS) {
    batch.set(db.collection('products').doc(product.id), product, { merge: true });
  }
  await batch.commit();
  console.log(`Seeded ${PRODUCTS.length} catalog products into ${projectId}.`);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
