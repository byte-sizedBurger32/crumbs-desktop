import {scrypt,randomBytes,createCipheriv,createDecipheriv} from 'node:crypto';
// A random data key encrypts files. The passphrase only wraps that key, so changing it is quick.
const MAGIC = Buffer.from('CRBE'),COST = {N:2**17,r:8,p:1};
export const MIN_PASSPHRASE = 8;
export const isSealed = bytes=>bytes.length>=32 && bytes.subarray(0,4).equals(MAGIC);
export function seal(key,bytes) {
  const iv = randomBytes(12),cipher = createCipheriv('aes-256-gcm',key,iv),body = Buffer.concat([cipher.update(bytes),cipher.final()]);
  return Buffer.concat([MAGIC,iv,cipher.getAuthTag(),body]);
}
export function unseal(key,bytes) {
  if (!isSealed(bytes)) throw Error('This file is not encrypted.');
  const decipher = createDecipheriv('aes-256-gcm',key,bytes.subarray(4,16),{authTagLength:16});decipher.setAuthTag(bytes.subarray(16,32));
  return Buffer.concat([decipher.update(bytes.subarray(32)),decipher.final()]);
}
function derive(passphrase,salt,{N,r,p}) {
  return new Promise((resolve,reject)=>scrypt(passphrase.normalize('NFKC'),salt,32,{N,r,p,maxmem:256*N*r},(error,key)=>error ? reject(error) : resolve(key)));
}
export async function createLock(passphrase,key = randomBytes(32)) {
  if (typeof passphrase !== 'string' || passphrase.length<MIN_PASSPHRASE || passphrase.length>1000) throw Error(`Use a passphrase of at least ${MIN_PASSPHRASE} characters.`);
  const salt = randomBytes(16);
  return {key,lock:{...COST,salt:salt.toString('base64'),key:seal(await derive(passphrase,salt,COST),key).toString('base64')}};
}
export async function openLock(lock,passphrase) {
  if (typeof passphrase !== 'string' || passphrase.length>1000) throw Error('Enter your passphrase.');
  const derived = await derive(passphrase,Buffer.from(lock.salt,'base64'),lock);
  try {return unseal(derived,Buffer.from(lock.key,'base64'));} catch {throw Error('That passphrase is not correct.');}
}
export const sealText = (key,lock,text)=>JSON.stringify({crumbs:'encrypted',version:1,lock,data:seal(key,Buffer.from(text,'utf8')).toString('base64')});
export const unsealText = (key,envelope)=>unseal(key,Buffer.from(envelope.data,'base64')).toString('utf8');
export function readEnvelope(text) {
  if (!text.startsWith('{"crumbs":"encrypted"')) return null;
  const value = JSON.parse(text),lock = value.lock;
  if (value.version !== 1 || typeof value.data !== 'string' || !lock || typeof lock.salt !== 'string' || typeof lock.key !== 'string' || lock.N !== COST.N || lock.r !== COST.r || lock.p !== COST.p) throw Error('This encrypted file is damaged or needs a newer version of Crumbs.');
  return value;
}
