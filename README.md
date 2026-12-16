# PULSE

ระบบลงทะเบียนอีเวนต์และคอนเสิร์ตฟรี พร้อมบัตร QR และการเช็กอิน พัฒนาด้วย React, Vite และ Supabase

| บทบาท | หน้าที่ |
| --- | --- |
| User | ค้นหางานสาธารณะ ลงทะเบียน เลือกที่นั่ง และดูหรือยกเลิกบัตรของบัญชีตัวเอง |
| Organizer | สร้างและเผยแพร่งานของตัวเอง กำหนดจำนวนหรือผังที่นั่ง ดูรายชื่อผู้ลงทะเบียน และเพิ่ม Staff ประจำงาน |
| Staff | สแกน QR หรือกรอกรหัสบัตรเพื่อเช็กอินให้กับงานที่ได้รับมอบหมาย |

## ตั้งค่า Supabase

1. สร้างโปรเจกต์ใน Supabase และเปิด Data API สำหรับ schema `public`
2. รัน migration ตามลำดับใน SQL Editor ของโปรเจกต์ ครั้งละหนึ่งไฟล์ สำหรับฐานข้อมูลที่ตั้งค่า PULSE ไว้แล้ว ให้รัน migration ที่ยังไม่ได้ใช้ [ฐานข้อมูลเริ่มต้น](./supabase/migrations/20261125000000_pulse.sql) · [Staff ประจำงาน](./supabase/migrations/20261125000100_event_staff_workspace.sql) · [เปิดรับลงทะเบียนอีกครั้ง](./supabase/migrations/20261125000200_reopen_closed_events.sql) · [ตรวจบทบาท Staff](./supabase/migrations/20261126000000_require_staff_role_for_event_assignments.sql) · [จำกัดข้อมูลผลเช็กอิน](./supabase/migrations/20261202000000_minimize_check_in_rpc_response.sql) · [คู่มือ migration ผ่าน CLI](https://supabase.com/docs/guides/local-development/database-migrations)
3. เปิด Email provider และอนุญาตการสมัครบัญชีใหม่ใน **Authentication → Sign In / Providers** เปิด Confirm email หากต้องการให้ผู้สมัครยืนยันอีเมล
4. ใน **Authentication → URL Configuration** ตั้ง **Site URL** เป็น origin ของเว็บ และเพิ่ม URL หน้าเข้าสู่ระบบที่อนุญาตใน **Redirect URLs** เช่น `http://localhost:5173/login` สำหรับเครื่องพัฒนา และ `https://your-app.example/login` โดยใช้โดเมนจริงสำหรับ Production
5. คัดลอก Project URL และ Publishable key จาก **Connect** ไปตั้งค่าในแอปตามด้านล่าง

[ตั้งค่า Supabase สำหรับ React](https://supabase.com/docs/guides/getting-started/quickstarts/reactjs) · [ตั้งค่า Redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls)

หากเปิดยืนยันอีเมลสำหรับผู้สมัครทั่วไป ให้กำหนด Custom SMTP ใน Supabase เพื่อให้ส่งเมลได้ถึงผู้รับนอกทีมโปรเจกต์ [ตั้งค่า SMTP สำหรับ Supabase Auth](https://supabase.com/docs/guides/auth/auth-smtp)

## รันเว็บ

ใช้ Node.js ที่รองรับ Vite 8 และตั้งค่าจาก `.env.example`

```powershell
npm ci
Copy-Item .env.example .env.local
```

```dotenv
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY
```

โปรเจกต์ Supabase ที่ใช้คีย์แบบเดิมสามารถตั้ง `VITE_SUPABASE_ANON_KEY` ได้ เก็บคีย์ `service_role` และ Secret key ไว้ฝั่งเซิร์ฟเวอร์

```powershell
npm run dev
```

เปิด `http://localhost:5173` เพื่อดู Explore หรือไปที่ `/register` เพื่อสมัครสมาชิก ผู้สมัครใหม่ได้รับบทบาท User และยืนยันผ่านลิงก์ที่ส่งทางอีเมลเมื่อเปิดใช้ Confirm email ลิงก์พากลับมาที่ `/login` หลังเข้าสู่ระบบจากหน้า Login ระบบเปิดหน้าตามบทบาทหรือส่งกลับไปยังหน้าที่ขอเปิดก่อนเข้าสู่ระบบ

## มุมมอง 3D ของ IMPACT ARENA

สำหรับงานที่ใช้ผัง `impact-arena` ให้เลือกโซน แถว และที่นั่งว่างที่หน้ารายละเอียดงาน ภาพ 360° จะแสดงใต้ผังทันที ลากเพื่อมองรอบตัว ใช้ปุ่มซูมหรือจีบสองนิ้ว กดปุ่มเป้าเพื่อกลับมองเวที ปุ่มลูกศรในภาพจะเปลี่ยนที่นั่งที่เลือกในแบบลงทะเบียนด้วย โดยข้ามที่นั่งที่ถูกจองแล้ว

เทมเพลต 42 โซนอิงความจุ 12,000 ที่นั่งตามข้อมูลของ [IMPACT ARENA](https://www.impact.co.th/th/organizers/venues/impact-arena) ผัง PULSE ใช้สีฟ้าอ่อนไปน้ำเงินเข้มตามระดับความสูง แบ่งเป็นฟลอร์ 2,304 ที่ ชั้น 2 จำนวน 2,708 ที่ และชั้น 3 จำนวน 6,988 ที่ จำนวนต่อโซน เลขที่นั่งและภาพจากกล้องเป็นแบบจำลอง การจัดเวทีจริงอาจต่างออกไป หากเครื่องไม่รองรับ WebGL 2 ยังเลือกที่นั่งและลงทะเบียนได้ตามปกติ

งานใหม่และงานร่างที่ใช้เทมเพลตเดิม 528 ที่นั่งจะได้ผังใหม่เมื่อบันทึกหรือเผยแพร่ งานที่เผยแพร่แล้วใช้ผังที่บันทึกในฐานข้อมูล หากต้องการเปลี่ยนงานเดิมที่ยังไม่เริ่มและไม่มีประวัติบัตร ให้ใช้ `node scripts/impact-upgrade.mjs EV-<รหัสงาน>` เพื่อสร้าง SQL สำหรับงานนั้น คำสั่งนี้พิมพ์ SQL อย่างเดียว ผู้ดูแลโครงการต้องตรวจสอบและรันทั้งชุดใน Supabase SQL Editor สคริปต์ตรวจผัง ล็อกการเขียนตารางงานชั่วคราว แล้วปรับผังและคืนค่า trigger ภายในธุรกรรมเดียว หากพบประวัติบัตรรวมถึงบัตรที่ยกเลิกจะยกเลิกการเปลี่ยนแปลง

เมื่อรัน `npm run dev` บน localhost หน้ารายละเอียดงาน IMPACT ARENA จะแสดงผังจำลอง 12,000 ที่นั่งครบทั้ง 42 โซนทันทีตาม URL ปกติ (โดยยังดึงข้อมูลงานจริงจาก Supabase และจำลองการลงทะเบียนโดยไม่สร้างบัตรจริงในฐานข้อมูล) หรือเปิด [หน้าทดลอง IMPACT ARENA](http://localhost:5173/tests/impact.html) และใช้ `node --test` ตรวจพิกัดกล้องและแนวสายตาถึงกลางเวที

## ให้สิทธิ์ Organizer และ Staff

ให้ผู้ดูแล Supabase สร้างบัญชีผ่าน **Authentication → Users** สำหรับ Staff และ Organizer โดยตรวจสอบอีเมลกับเจ้าของบัญชีก่อน คัดลอก User UID จากบัญชีที่สร้าง แล้วกำหนดบทบาทใน SQL Editor ใช้ `staff` สำหรับ Staff หรือ `organizer` สำหรับ Organizer

```sql
update public.profiles
set role = 'staff'
where id = '<auth-user-uid>';
```

หากอีเมลถูกใช้สมัครไปแล้ว ให้ตรวจว่าใครควบคุมบัญชีเดิมก่อนพิจารณาให้สิทธิ์ หรือสร้างบัญชีทีมงานด้วยอีเมลอื่นที่ตรวจสอบแล้ว

Organizer เปิดงานของตัวเองจากรายการงาน แล้วไปที่แท็บ **Staff → เพิ่ม Staff** และกรอกอีเมลบัญชี Staff ที่แอดมินสร้างให้ ระบบจะตรวจอีเมลและบทบาท `staff` ก่อนมอบหมายงาน บัญชีที่เคยได้รับมอบหมายจะใช้สิทธิ์ได้เมื่อมีบทบาท `staff` เมื่อเผยแพร่งาน Staff จะพบงานที่เมนู **เช็กอิน** (`/staff`) หากเปิดเว็บอยู่ ให้โหลดหน้าใหม่เพื่ออัปเดตสิทธิ์

## Build และเผยแพร่เว็บ

ตั้งค่า Supabase ตามด้านบนแล้วรันคำสั่งนี้บนเครื่องที่เชื่อมต่อ Supabase ได้

```powershell
npm run build
tar.exe -a -c -f dist.zip -C dist .
```

อัปโหลด `dist.zip` ใน DirectAdmin แล้วแตกไฟล์ลง `domains/pulse.chiqq888.me/public_html` ให้ `index.html`, `.htaccess` และ `assets/` อยู่ที่รากของ `public_html` ใช้ HTTPS เพื่อให้เบราว์เซอร์เปิดกล้องสแกน QR ได้

ตอน build ระบบอ่านข้อมูลงานสาธารณะจาก Supabase ด้วย Publishable key หรือ Anon key เพื่อสร้าง HTML สำหรับพรีวิวลิงก์และ `sitemap.xml` รูปพรีวิวใช้ Poster URL ของงาน สำหรับรูปใหม่ให้ใช้ URL ถาวรที่เปิดได้สาธารณะ เพราะลิงก์ไฟล์แนบจาก Discord มีวันหมดอายุ

เมื่อเผยแพร่งานใหม่หรือแก้ชื่อ คำอธิบาย หรือรูปปก ให้ build และอัปโหลด ZIP ใหม่เพื่ออัปเดตพรีวิวและ sitemap หน้าอีเวนต์ยังอ่านข้อมูลล่าสุดจาก Supabase เมื่อเปิดในเบราว์เซอร์ หลังอัปโหลด สามารถตรวจ `og:image` ใน View Page Source ของลิงก์งานก่อนลองแชร์ใน Discord

### บังคับ HTTPS เฉพาะ `pulse.chiqq888.me`

หลังตรวจ diff ให้เปิด Cloudflare Dashboard ของ zone `chiqq888.me` ไปที่ **Rules → Overview → Create rule → Redirect Rule** ตั้งชื่อ `PULSE HTTP to HTTPS` เลือก **Custom filter expression** และใช้ค่าต่อไปนี้

| ช่อง | ค่า |
| --- | --- |
| Match expression | `(http.host eq "pulse.chiqq888.me" and not ssl)` |
| Destination type | **Dynamic** |
| Destination expression | `concat("https://pulse.chiqq888.me", raw.http.request.uri.path)` |
| Status code | **301** |
| Preserve query string | **Enabled** |

ตรวจว่า DNS ของ `pulse.chiqq888.me` เป็น **Proxied** และวางกฎนี้ก่อน redirect อื่นที่อาจจับ hostname เดียวกัน ใช้ค่าระดับ zone เดิมสำหรับ **Always Use HTTPS** เพื่อไม่กระทบ `chiqq888.me` หรือ `shop.chiqq888.me`. [คู่มือ Cloudflare Single Redirects](https://developers.cloudflare.com/rules/url-forwarding/single-redirects/create-dashboard/) · [Cloudflare ssl](https://developers.cloudflare.com/ruleset-engine/rules-language/fields/reference/ssl/) · [Cloudflare raw path](https://developers.cloudflare.com/ruleset-engine/rules-language/fields/reference/raw.http.request.uri.path/)

เก็บ status และ `Location` ก่อนเปิดกฎ แล้วรันซ้ำหลังเปิดกฎ ตัวอย่าง HTTP ของ PULSE ต้องตอบ `301` และมี `Location: https://pulse.chiqq888.me/user/events/EV-DEMO?utm_source=cf-check&next=%2Fstaff%2Fcheck-in` ส่วนคำขอ HTTPS ของ PULSE และอีกสอง hostname ให้เทียบกับผลก่อนเปิดกฎ

```powershell
curl.exe -sS -D - -o NUL "http://pulse.chiqq888.me/user/events/EV-DEMO?utm_source=cf-check&next=%2Fstaff%2Fcheck-in"
curl.exe -sS -D - -o NUL "https://pulse.chiqq888.me/user/events/EV-DEMO?utm_source=cf-check&next=%2Fstaff%2Fcheck-in"
curl.exe -sS -D - -o NUL "http://chiqq888.me/"
curl.exe -sS -D - -o NUL "http://shop.chiqq888.me/"
```

### ลำดับปล่อย RPC เช็กอิน

1. หลังตรวจ diff ให้ build และปล่อย frontend ก่อน หน้า Staff ใหม่อ่านได้ทั้ง response เดิมและแบบลดฟิลด์ และแสดงเฉพาะข้อความสำหรับผลที่บัตรใช้ไม่ได้ ช่วงนี้ RPC ของฐานข้อมูลเดิมยังคืน payload เดิมทางเครือข่าย
2. ใน Supabase SQL Editor ของ Production ตรวจนิยามปัจจุบันด้วย `select pg_get_functiondef('pulse_private.check_ticket(text,text,boolean)'::regprocedure);` เทียบส่วนตรวจ role, assignment, เจ้าของงาน, รหัสงาน และ lock กับนิยามใน migration แล้วรัน [`20261202000000_minimize_check_in_rpc_response.sql`](./supabase/migrations/20261202000000_minimize_check_in_rpc_response.sql) หนึ่งครั้งกับฐานข้อมูลที่ลง migration เดิมแล้ว Client รุ่นเก่าที่ยังค้างอยู่ยังยืนยันบัตรได้ เพราะชื่อ RPC และ `ticket.id` ในผล `READY` เหมือนเดิม ให้โหลดหน้าใหม่หากยังเห็นช่องอีเมลหรือรหัสบัตรว่างจาก UI รุ่นเก่า
3. ตรวจจากหน้า Staff และ response จริงของทั้งสอง RPC ด้วยบัตรทดสอบที่กำหนดไว้ ตรวจว่า `READY` มี `ticket.id`, confirm ได้ `CHECKED_IN_SUCCESS` พร้อมเวลา, ทุกผลไม่มีอีเมล และผลบัตรใช้แล้วหรือยกเลิกคืน `ticket: null` ตรวจด้วยว่าบัญชีที่ไม่มีสิทธิ์ได้ `FORBIDDEN` และผู้ใช้ทั่วไปยังสมัครแล้วเริ่มใช้งานได้ทันทีเมื่อปิด **Confirm email** ตามค่าเดิม

[ข้อกำหนดผลิตภัณฑ์](./PULSE_Requirements_TH.md) · [สถาปัตยกรรมและข้อมูล](./PULSE_Technical_Spec_TH.md)
