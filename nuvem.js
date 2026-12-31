// Login Google e dados por pessoa no Firestore: users/{uid}/pontos/{idDoPonto}
import { firebaseConfig } from './config.js';
const V = 'https://www.gstatic.com/firebasejs/12.17.1/';
let A, F, auth, db, uid = null, parar = null;
export const configurada = !!firebaseConfig;

export async function iniciar({ aoUsuario, aoDados, aoRoteiros, aoErro }) {
  if (!configurada) return aoUsuario(null);
  const app = (await import(V + 'firebase-app.js')).initializeApp(firebaseConfig);
  A = await import(V + 'firebase-auth.js');
  F = await import(V + 'firebase-firestore.js');
  // A cópia local serve só para funcionar sem internet. A fonte é a nuvem.
  try { db = F.initializeFirestore(app, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) }); }
  catch { db = F.getFirestore(app); }
  auth = A.getAuth(app);
  A.onAuthStateChanged(auth, u => {
    parar?.(); parar = null; uid = u?.uid ?? null;
    aoUsuario(u ? { nome: u.displayName || u.email, email: u.email } : null);
    if (!u) return aoDados({}, false); // roteiros montados sem conta ficam na tela até a pessoa entrar
    const a = F.onSnapshot(F.collection(db, 'users', uid, 'pontos'), { includeMetadataChanges: true }, s => {
      const d = {}; s.forEach(x => { d[x.id] = x.data(); });
      aoDados(d, s.metadata.hasPendingWrites || s.metadata.fromCache);
    }, aoErro), b = F.onSnapshot(F.collection(db, 'users', uid, 'roteiros'), { includeMetadataChanges: true }, s => { const d = {}; s.forEach(x => { d[x.id] = x.data(); }); aoRoteiros(d, s.metadata.fromCache); }, aoErro);
    parar = () => { a(); b(); };
  });
}
export const entrar = () => A.signInWithPopup(auth, new A.GoogleAuthProvider());
export async function sair() { parar?.(); parar = null; await A.signOut(auth); await F.terminate(db); await F.clearIndexedDbPersistence(db); }
const doc = id => F.doc(db, 'users', uid, 'pontos', id);
export const salvar = (id, campos) => F.setDoc(doc(id), { ...campos, atualizado: new Date().toISOString() }, { merge: true });
const docR = dia => F.doc(db, 'users', uid, 'roteiros', dia);
export const salvarRoteiro = (dia, { ini, itens, auto }) => F.setDoc(docR(dia), { ini, itens, auto: !!auto, atualizado: new Date().toISOString() });
export const apagarRoteiro = dia => F.deleteDoc(docR(dia));
async function emLotes(lista, fn) {
  for (let i = 0; i < lista.length; i += 400) {
    const b = F.writeBatch(db); lista.slice(i, i + 400).forEach(x => fn(b, x)); await b.commit();
  }
}
export const apagar = ids => emLotes(ids, (b, id) => b.delete(doc(id)));
export const importar = pontos => emLotes(Object.entries(pontos), (b, [id, d]) => b.set(doc(id), d));
