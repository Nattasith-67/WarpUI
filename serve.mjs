/* global process, console, Buffer */
import { spawn } from 'node:child_process'; // ใช้สั่งรัน upload.mjs
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'; // จัดการไฟล์
import { createServer } from 'node:http'; // สร้างเซิร์ฟเวอร์ในเครื่อง
import { basename, join, resolve } from 'node:path'; // จัดการ path
import { createInterface } from 'node:readline/promises'; // ถามยืนยันใน terminal

const dir = resolve('exports'); // โฟลเดอร์เก็บไฟล์ export
const rl = createInterface({ input: process.stdin, output: process.stdout }); // รับคำตอบจากคีย์บอร์ด
let busy = false; // กันการ export ซ้อนกัน

createServer((req, res) => { // รับคำขอจาก plugin
  const reply = (status, text) => { // ส่งคำตอบกลับ
    res.writeHead(status, { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'text/plain; charset=utf-8' }); // อนุญาตให้ plugin อ่านได้
    res.end(text); // จบคำตอบ
  };
  if (req.method !== 'POST' || busy) return reply(409, 'เซิร์ฟเวอร์ไม่ว่างหรือคำขอไม่ถูกต้อง'); // ปฏิเสธคำขอ
  busy = true; // เริ่มทำงาน
  const chunks = []; // ชิ้นส่วนข้อมูล
  req.on('data', (c) => chunks.push(c)); // รับข้อมูล
  req.on('end', async () => { // รับครบแล้ว
    try { // ลองทำงาน
      const { xml, images } = JSON.parse(Buffer.concat(chunks).toString()); // แกะข้อมูล
      const answer = await rl.question(`ได้รับรูป ${images.length} รูป อัปโหลดไหม (y/n) `); // กันเว็บอื่นแอบส่งมา
      if (answer.trim().toLowerCase() !== 'y') return reply(403, 'ยกเลิกแล้ว'); // ไม่ยืนยัน
      rmSync(dir, { recursive: true, force: true }); // ลบของรอบก่อน
      mkdirSync(dir); // สร้างใหม่
      writeFileSync(join(dir, 'WarpUI.rbxmx'), xml); // บันทึกไฟล์โมเดล
      for (const img of images) writeFileSync(join(dir, basename(img.name)), Buffer.from(img.data, 'base64')); // บันทึกรูป
      rl.pause(); // พักการรับคีย์บอร์ด
      const code = await new Promise((done) => spawn(process.execPath, ['upload.mjs', dir], { stdio: 'inherit' }).on('close', done)); // อัปโหลด
      if (code !== 0) return reply(500, 'อัปโหลดไม่สำเร็จ ดู terminal'); // ล้มเหลว
      reply(200, `อัปโหลด ${images.length} รูปแล้ว: ${join(dir, 'WarpUI-ready.rbxmx')}`); // สำเร็จ
    } catch (e) { // มีข้อผิดพลาด
      console.error(e); // แสดงใน terminal
      reply(500, String(e)); // แจ้ง plugin
    } finally { // ทำเสมอ
      busy = false; // พร้อมรับงานใหม่
    }
  });
}).listen(3000, 'localhost', () => console.log('WarpUI server พร้อมที่ http://localhost:3000')); // เปิดรับเฉพาะในเครื่อง
