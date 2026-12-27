const { applicationDefault, initializeApp } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');

function getArgument(name) {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

async function main() {
  const uid = getArgument('uid');
  const role = getArgument('role');
  const projectId = getArgument('project');
  if (!uid || !['admin', 'dealer'].includes(role) || !projectId) {
    throw new Error('Usage: node scripts/set-custom-claim.js --project <project-id> --uid <firebase-auth-uid> --role <admin|dealer>');
  }

  initializeApp({ credential: applicationDefault(), projectId });
  const auth = getAuth();
  const user = await auth.getUser(uid);
  await auth.setCustomUserClaims(uid, { ...user.customClaims, [role]: true });
  console.log(`Granted ${role} access to Firebase user ${uid}. Ask the user to sign out and back in to refresh their token.`);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
