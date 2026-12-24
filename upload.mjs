/* global process, console, fetch, FormData, Blob, setTimeout */
import { createHash } from 'node:crypto'; // ใช้ทำลายนิ้วมือของรูป
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'; // อ่านเขียนไฟล์
import { join } from 'node:path'; // ต่อ path

const { ROBLOX_API_KEY: key, ROBLOX_USER_ID: userId } = process.env; // อ่าน key และ user ID จากตัวแปรระบบ
const dir = process.argv[2]; // โฟลเดอร์ที่มีไฟล์ export
if (!key || !userId || !dir) { // ข้อมูลไม่ครบ
  console.error('ต้องตั้ง ROBLOX_API_KEY, ROBLOX_USER_ID และระบุโฟลเดอร์'); // แจ้งวิธีใช้
  process.exit(1); // หยุด
}
const api = 'https://apis.roblox.com/assets/v1'; // ที่อยู่ Assets API
const cacheFile = 'asset-ids.json'; // จำรูปที่เคยอัปโหลด
const cache = existsSync(cacheFile) ? JSON.parse(readFileSync(cacheFile, 'utf8')) : {}; // โหลดรายการเดิม
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); // แปลงอักขระพิเศษ

async function request(url, options = {}) { // เรียก API
  const res = await fetch(url, { ...options, headers: { 'x-api-key': key } }); // แนบ key
  if (!res.ok) throw new Error(`${res.status} ${await res.text()}`); // แจ้งเมื่อผิดพลาด
  return res.json(); // คืนผลลัพธ์
}

async function upload(name, bytes) { // อัปโหลดรูปหนึ่งรูป
  const form = new FormData(); // ข้อมูลที่จะส่ง
  form.append('request', JSON.stringify({ assetType: 'Image', displayName: name.slice(0, 50), description: 'WarpUI', creationContext: { creator: { userId } } })); // รายละเอียด
  form.append('fileContent', new Blob([bytes], { type: 'image/png' }), `${name}.png`); // ไฟล์รูป
  let op = await request(`${api}/assets`, { method: 'POST', body: form }); // เริ่มอัปโหลด
  const id = op.path.split('/').pop(); // รหัสงาน
  for (let i = 0; i < 30 && !op.done; i++) { // รอจนเสร็จ
    await new Promise((r) => setTimeout(r, 2000)); // พัก 2 วินาที
    op = await request(`${api}/operations/${id}`); // ถามสถานะ
  }
  if (!op.response?.assetId) throw new Error(`อัปโหลด ${name} ไม่สำเร็จ: ${JSON.stringify(op)}`); // ไม่ได้ ID
  return op.response.assetId; // คืน Asset ID
}

const model = join(dir, 'WarpUI.rbxmx'); // ไฟล์ที่ได้จาก plugin
let xml = readFileSync(model, 'utf8'); // อ่านเนื้อหา
for (const file of readdirSync(dir).filter((f) => f.endsWith('.png'))) { // ทำทีละรูป
  const name = file.slice(0, -4); // ชื่อ object ตรงกับชื่อไฟล์
  const tag = `<string name="Name">${esc(name)}</string>`; // ตำแหน่งของ object ในไฟล์
  if (!xml.includes(tag)) continue; // รูปที่ไม่เกี่ยวให้ข้าม
  const bytes = readFileSync(join(dir, file)); // อ่านรูป
  const hash = createHash('sha256').update(bytes).digest('hex'); // ลายนิ้วมือของรูป
  if (!cache[hash]) { // ยังไม่เคยอัปโหลด
    cache[hash] = await upload(name, bytes); // อัปโหลด
    writeFileSync(cacheFile, JSON.stringify(cache, null, 2)); // บันทึกทันที
  }
  xml = xml.replace(tag, () => `${tag}<Content name="Image"><url>rbxassetid://${cache[hash]}</url></Content>`); // ใส่รูปลง object
  console.log(`${file} -> ${cache[hash]}`); // รายงานผล
}
writeFileSync(join(dir, 'WarpUI-ready.rbxmx'), xml); // บันทึกไฟล์พร้อมใช้
console.log('เสร็จ: WarpUI-ready.rbxmx'); // แจ้งว่าเสร็จ
