figma.showUI(__html__, { themeColors: true, width: 320, height: 640 }); // เปิดหน้าต่าง plugin ตามธีมของ Figma ขนาด 320x640

type Img = { name: string; bytes: Uint8Array }; // ชนิดข้อมูลของรูป PNG: ชื่อไฟล์และข้อมูล
type Box = { x: number; y: number; width: number; height: number }; // ชนิดข้อมูลของกรอบ: ตำแหน่งและขนาด
const images: Img[] = []; // รายการรูปที่ต้องให้ดาวน์โหลด
let refId = 0; // ตัวนับสำหรับรหัสของ object ในไฟล์ Roblox

const esc = (s: string) => // ฟังก์ชันแปลงอักขระพิเศษ
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); // แทน & < > " เพื่อไม่ให้ XML เสีย

const prop = (type: string, name: string, value: string | number | boolean) => // ฟังก์ชันสร้าง property ทั่วไป
  `<${type} name="${name}">${value}</${type}>`; // คืนแท็ก XML ตามชนิด ชื่อ และค่า
const color = (name: string, c: RGB) => // ฟังก์ชันสร้าง property สี
  `<Color3 name="${name}"><R>${c.r}</R><G>${c.g}</G><B>${c.b}</B></Color3>`; // คืนแท็ก Color3 แบบ R G B
const udim2 = (name: string, x: number, y: number) => // ฟังก์ชันสร้าง UDim2 สำหรับตำแหน่งหรือขนาด
  `<UDim2 name="${name}"><XS>0</XS><XO>${Math.round(x)}</XO><YS>0</YS><YO>${Math.round(y)}</YO></UDim2>`; // ใช้ Offset (pixel) ปัดเป็นจำนวนเต็ม ส่วน Scale เป็น 0
const item = (cls: string, props: string, children = '') => // ฟังก์ชันสร้าง object ของ Roblox
  `<Item class="${cls}" referent="R${refId++}"><Properties>${props}</Properties>${children}</Item>`; // รวมชนิด รหัส property และลูกเป็นแท็ก Item

const TEXT_CLASSES = ['TextLabel', 'TextButton', 'TextBox']; // ชนิดที่มีข้อความ
const CLASSES = ['Frame', 'CanvasGroup', 'ScrollingFrame', ...TEXT_CLASSES, 'ImageLabel', 'ImageButton']; // ชนิดที่เลือกได้

function sendSelection() { // ส่งข้อมูล layer ที่เลือกไปให้ UI
  const picked = figma.currentPage.selection; // layer ที่เลือกอยู่
  const values = new Set(picked.map((n) => n.getPluginData('class'))); // ชนิดที่ตั้งไว้ของแต่ละ layer
  figma.ui.postMessage({ type: 'selection', names: picked.map((n) => n.name), count: picked.length, value: values.size === 1 ? [...values][0] : 'mixed' }); // ส่งชื่อ จำนวน และชนิด
}
async function sendPreview() { // ส่งภาพตัวอย่างของ layer ที่เลือก
  const [node, more] = figma.currentPage.selection; // layer แรกและตัวถัดไป
  if (!node || more) return figma.ui.postMessage({ type: 'preview' }); // แสดงเมื่อเลือกอันเดียว
  const bytes = await node.exportAsync({ format: 'PNG', constraint: { type: 'HEIGHT', value: 120 } }); // ภาพเล็ก
  if (figma.currentPage.selection[0] !== node) return; // เลือกอันอื่นไปแล้ว
  figma.ui.postMessage({ type: 'preview', bytes, hover: node.getPluginData('hover'), click: node.getPluginData('click') }); // ส่งไป UI
}
figma.on('selectionchange', () => void sendPreview()); // อัปเดตภาพตัวอย่าง
figma.on('selectionchange', sendSelection); // อัปเดตเมื่อเลือก layer ใหม่

// LocalScript shipped inside the ScreenGui
const ANIMATOR = `local RunService = game:GetService("RunService")
local gui = script.Parent

local SPIN_SPEED = 90 -- degrees per second
local MOVE_SPEED = 2 -- gradient movement speed

local spin, move = {}, {}
local function add(obj)
\tif obj:IsA("UIGradient") then
\t\tif obj.Name == "SpinGradient" then
\t\t\ttable.insert(spin, obj)
\t\telseif obj.Name == "MoveGradient" then
\t\t\ttable.insert(move, obj)
\t\tend
\tend
end

for _, obj in gui:GetDescendants() do
\tadd(obj)
end
gui.DescendantAdded:Connect(add)

local TweenService = game:GetService("TweenService")
local UserInputService = game:GetService("UserInputService")
local info = TweenInfo.new(0.15, Enum.EasingStyle.Quad, Enum.EasingDirection.Out)

local function bind(scale)
\tif not scale:IsA("UIScale") then return end
\tlocal tag, hover, click = table.unpack(string.split(scale.Name, "|"))
\tif tag ~= "Anim" then return end
\tlocal target = scale.Parent
\tlocal position, rotation = target.Position, target.Rotation
\tlocal over, down = false, false

\tlocal function update()
\t\tlocal size, lift, tilt = 1, 0, 0
\t\tif over then
\t\t\tif hover == "Grow" then size = 1.1
\t\t\telseif hover == "Shrink" then size = 0.95
\t\t\telseif hover == "Lift" then lift = -6
\t\t\telseif hover == "Tilt" then tilt = 5 end
\t\tend
\t\tif down then
\t\t\tif click == "Press" then size = 0.9
\t\t\telseif click == "Bounce" then size = 1.18 end
\t\tend
\t\tTweenService:Create(scale, info, { Scale = size }):Play()
\t\tTweenService:Create(target, info, { Position = position + UDim2.fromOffset(0, lift), Rotation = rotation + tilt }):Play()
\tend

\ttarget.MouseEnter:Connect(function() over = true; update() end)
\ttarget.MouseLeave:Connect(function() over = false; update() end)
\tlocal function isPress(input)
\t\treturn input.UserInputType == Enum.UserInputType.MouseButton1 or input.UserInputType == Enum.UserInputType.Touch
\tend
\ttarget.InputBegan:Connect(function(input)
\t\tif isPress(input) then down = true; update() end
\tend)
\tUserInputService.InputEnded:Connect(function(input)
\t\tif down and isPress(input) then down = false; update() end
\tend)
end

for _, obj in gui:GetDescendants() do
\tbind(obj)
end
gui.DescendantAdded:Connect(bind)

RunService.RenderStepped:Connect(function(dt)
\tfor _, g in spin do
\t\tg.Rotation = (g.Rotation + SPIN_SPEED * dt) % 360
\tend
\tlocal x = math.sin(os.clock() * MOVE_SPEED) * 0.5
\tfor _, g in move do
\t\tg.Offset = Vector2.new(x, 0)
\tend
end)
`;

function solid(node: SceneNode): SolidPaint | undefined { // หาสีพื้นแบบทึบของ layer
  if (!('fills' in node) || node.fills === figma.mixed) return undefined; // ถ้าไม่มี fills หรือมีหลายค่าปนกัน ให้ข้าม
  return [...node.fills].reverse().find((f): f is SolidPaint => f.type === 'SOLID' && f.visible !== false); // คืนสีทึบชั้นบนสุดที่มองเห็น
}

function corner(node: SceneNode): string { // สร้างมุมมน
  if (!('cornerRadius' in node)) return ''; // layer ที่ไม่มีมุมมนให้ข้าม
  let r = typeof node.cornerRadius === 'number' ? node.cornerRadius : 0; // อ่านรัศมีมุม ถ้าแต่ละมุมไม่เท่ากันใช้ 0
  if (node.type === 'ELLIPSE') r = Math.min(node.width, node.height) / 2; // วงกลมใช้รัศมีครึ่งหนึ่งของด้าน
  return r > 0 // ตรวจว่ามีมุมมนไหม
    ? item('UICorner', `<UDim name="CornerRadius"><S>0</S><O>${Math.round(r)}</O></UDim>`) // ถ้ามี สร้าง UICorner
    : ''; // ถ้าไม่มี คืนค่าว่าง
}

function linearGradient(node: SceneNode): GradientPaint | undefined { // หาไล่สีแบบเส้นตรง
  if (!('fills' in node) || node.fills === figma.mixed) return undefined; // ถ้าไม่มี fills ให้ข้าม
  const top = [...node.fills].reverse().find((f) => f.visible !== false); // เอา fill ชั้นบนสุดที่มองเห็น
  return top?.type === 'GRADIENT_LINEAR' ? top : undefined; // คืนค่าเฉพาะเมื่อเป็นไล่สีเส้นตรง
}

function uiGradient(paint: GradientPaint, name = 'UIGradient'): string { // สร้าง UIGradient
  const stops = [...paint.gradientStops]; // คัดลอกจุดสีทั้งหมด
  // Roblox requires keypoints at 0 and 1 // Roblox ต้องมีจุดที่ 0 และ 1
  if (stops[0].position > 0) stops.unshift({ ...stops[0], position: 0 }); // เติมจุดเริ่มต้นถ้ายังไม่มี
  const last = stops[stops.length - 1]; // เก็บจุดสีสุดท้าย
  if (last.position < 1) stops.push({ ...last, position: 1 }); // เติมจุดสิ้นสุดถ้ายังไม่มี
  const [a, b] = paint.gradientTransform[0]; // อ่านทิศทางของไล่สี
  const alpha = paint.opacity ?? 1; // ความทึบรวมของ fill
  return item('UIGradient',
    prop('string', 'Name', name) + // ชื่อที่สคริปต์ใช้ค้นหา // เริ่มสร้าง object UIGradient
    prop('ColorSequence', 'Color', // ลำดับสีของไล่สี
      stops.map((s) => `${s.position} ${s.color.r} ${s.color.g} ${s.color.b} 0 `).join('')) + // แต่ละจุด: ตำแหน่ง แดง เขียว น้ำเงิน
    prop('NumberSequence', 'Transparency', // ลำดับความโปร่งใส
      stops.map((s) => `${s.position} ${1 - s.color.a * alpha} 0 `).join('')) + // แปลง alpha ของ Figma เป็น Transparency
    prop('float', 'Rotation', Math.round((Math.atan2(b, a) * 180) / Math.PI))); // คำนวณมุมหมุนเป็นองศา
}

function uiStroke(node: SceneNode): string { // สร้างเส้นขอบ
  if (!('strokes' in node)) return ''; // layer ที่ไม่มี strokes ให้ข้าม
  const paint = node.strokes.find((p): p is SolidPaint | GradientPaint => (p.type === 'SOLID' || p.type === 'GRADIENT_LINEAR') && p.visible !== false); // เส้นขอบสีทึบหรือไล่สี
  const weight = 'strokeWeight' in node && typeof node.strokeWeight === 'number' ? node.strokeWeight : 0; // อ่านความหนาเส้น
  if (!paint || weight <= 0) return ''; // ไม่มีเส้นขอบก็คืนค่าว่าง
  return item('UIStroke', // เริ่มสร้าง object UIStroke
    color('Color', paint.type === 'SOLID' ? paint.color : { r: 1, g: 1, b: 1 }) + // ไล่สีต้องใช้พื้นขาว
    prop('float', 'Thickness', 'strokeAlign' in node && node.strokeAlign === 'CENTER' && node.type === 'TEXT' ? weight / 2 : weight) + // ความหนา
    prop('float', 'Transparency', 1 - (paint.opacity ?? 1)) + // ความโปร่งใส
    prop('token', 'ApplyStrokeMode', node.type === 'TEXT' ? 0 : 1) +
    // Follow Figma's stroke alignment (Outer 0, Center 1, Inner 2)
    prop('token', 'BorderStrokePosition', { OUTSIDE: 0, CENTER: 1, INSIDE: 2 }['strokeAlign' in node ? node.strokeAlign : 'OUTSIDE']), // ตำแหน่งเส้นขอบตาม Figma
    paint.type === 'GRADIENT_LINEAR' ? uiGradient(paint, 'SpinGradient') : ''); // UIGradient ในเส้นขอบ ใช้หมุนสีได้
}

const TEXT_SCALE = 1.2; // ขยายขนาดตัวอักษร เพราะ Roblox แสดงเล็กกว่า Figma ปรับได้
const FONTS: Record<string, string> = { // ชื่อฟอนต์ Figma -> ไฟล์ฟอนต์ Roblox
  'Fredoka One': 'FredokaOne', Fredoka: 'FredokaOne', 'Luckiest Guy': 'LuckiestGuy', Montserrat: 'Montserrat',
  Nunito: 'Nunito', Roboto: 'Roboto', 'Builder Sans': 'BuilderSans', Gotham: 'GothamSSm',
};

function fontFace(text: TextNode): string { // สร้าง FontFace ของ Roblox
  const font = text.fontName === figma.mixed ? undefined : text.fontName; // ฟอนต์ของข้อความ
  const family = FONTS[font?.family ?? ''] ?? 'GothamSSm'; // ฟอนต์ที่ไม่รู้จักใช้ Gotham
  const weight = typeof text.fontWeight === 'number' ? Math.round(text.fontWeight / 100) * 100 : 700; // ความหนา
  return `<Font name="FontFace"><Family><url>rbxasset://fonts/families/${family}.json</url></Family>` + // ตระกูลฟอนต์
    `<Weight>${weight}</Weight><Style>${font?.style.includes('Italic') ? 'Italic' : 'Normal'}</Style></Font>`; // ความหนาและตัวเอียง
}

// Shapes that Roblox cannot draw natively are exported as PNG
function canRotate(node: SceneNode): boolean { // หมุนใน Roblox ได้โดยไม่ต้องเป็นรูป
  return (node.type === 'RECTANGLE' || node.type === 'ELLIPSE' || node.type === 'TEXT') || (node.type === 'FRAME' && node.children.length === 0);
}

// Layers with children are never merged into one picture
const isContainer = (node: SceneNode): boolean => // เป็น layer ที่มีลูกไหม
  'children' in node && node.type !== 'BOOLEAN_OPERATION' && node.children.length > 0;

function needsImage(node: SceneNode): boolean { // ตรวจว่าต้องส่งออกเป็นรูปภาพไหม
  if (isContainer(node)) return false; // มีลูก ให้แยกชั้นไว้
  if ('rotation' in node && Math.abs(node.rotation) > 0.01 && !canRotate(node)) return true; // ถูกหมุน ให้เป็นรูป
  if (['VECTOR', 'STAR', 'POLYGON', 'LINE', 'BOOLEAN_OPERATION'].includes(node.type)) return true; // รูปทรง vector ให้เป็นรูป
  if (node.type === 'ELLIPSE' && Math.abs(node.width - node.height) > 0.5) return true; // วงรีที่ไม่กลม ให้เป็นรูป
  if ('fills' in node && node.fills !== figma.mixed) { // ตรวจชนิดของ fill
    if (node.fills.some((f) => f.visible !== false && f.type !== 'SOLID' && f.type !== 'GRADIENT_LINEAR')) { // มี fill ที่ไม่ใช่สีทึบหรือไล่สีเส้นตรง เช่น รูปภาพ
      if (!('children' in node) || node.children.length === 0) return true; // และไม่มีลูก ให้เป็นรูป
    }
  }
  return false; // นอกนั้นสร้างเป็น object ของ Roblox ได้
}

// A layer with children and an image fill: export the fill alone, so the children stay editable
async function imageBackground(node: SceneNode): Promise<string> { // สร้างรูปพื้นหลัง
  if (!('children' in node) || !('fills' in node) || node.fills === figma.mixed) return ''; // ไม่ใช่ layer ที่มีลูกและสีพื้น
  const fills = node.fills.filter((f) => f.type === 'IMAGE' && f.visible !== false); // เอาเฉพาะ fill รูปภาพ
  if (fills.length === 0) return ''; // ไม่มีรูป
  const rect = figma.createRectangle(); // สี่เหลี่ยมชั่วคราว
  const file = `${images.length + 1}_background.png`; // ชื่อไฟล์ไม่ซ้ำ
  try { // ลองส่งออก
    rect.resize(node.width, node.height); // ขนาดเท่า layer
    if ('cornerRadius' in node && typeof node.cornerRadius === 'number') rect.cornerRadius = node.cornerRadius; // มุมมนเดียวกัน
    rect.fills = fills; // ใส่รูปเดียวกัน
    images.push({ name: file, bytes: await rect.exportAsync({ format: 'PNG' }) }); // สร้าง PNG
  } finally { // ทำเสมอ
    rect.remove(); // ลบสี่เหลี่ยมชั่วคราว
  }
  return item('ImageLabel', // รูปพื้นหลังใน Roblox
    prop('string', 'Name', file.slice(0, -4)) + // ชื่อตรงกับไฟล์
    udim2('Position', 0, 0) + // มุมซ้ายบน
    udim2('Size', node.width, node.height) + // เต็ม layer
    prop('int', 'ZIndex', 0) + // อยู่หลังสุด
    prop('int', 'BorderSizePixel', 0) + // ไม่มีเส้นขอบ
    prop('float', 'BackgroundTransparency', 1)); // พื้นโปร่งใส
}

// Roblox GUI objects have no blend modes: imitate them with transparency and keep the layers
const BLEND_STRENGTH: Record<string, number> = { OVERLAY: 0.45, SOFT_LIGHT: 0.3 }; // ความเข้มที่เหลือ ปรับได้

function strength(node: SceneNode): number { // ความเข้มของ layer ตาม blend mode
  const own = 'blendMode' in node ? node.blendMode : 'NORMAL'; // โหมดของ layer
  const paint = 'fills' in node && node.fills !== figma.mixed ? node.fills.find((f) => f.visible !== false && (f.blendMode ?? '') in BLEND_STRENGTH) : undefined; // โหมดของ fill
  return BLEND_STRENGTH[own] ?? BLEND_STRENGTH[paint?.blendMode ?? ''] ?? 1; // โหมดอื่นคงเดิม
}

// Wraps convertNode: layers with an effect get a centre anchor and a named UIScale
async function convert(node: SceneNode, origin: Box, z: number): Promise<string> { // แปลง layer พร้อมใส่เอฟเฟกต์
  const xml = await convertNode(node, origin, z); // แปลงตามปกติ
  const hover = node.getPluginData('hover'); // เอฟเฟกต์ตอนชี้
  const click = node.getPluginData('click'); // เอฟเฟกต์ตอนกด
  if (!xml || (!hover && !click)) return xml; // ไม่มีเอฟเฟกต์
  const size = /<UDim2 name="Size"><XS>0<\/XS><XO>(-?\d+)<\/XO><YS>0<\/YS><YO>(-?\d+)/.exec(xml); // ขนาดของ object
  const w = Number(size?.[1] ?? 0); // ความกว้าง
  const h = Number(size?.[2] ?? 0); // ความสูง
  return xml
    .replace(/<UDim2 name="Position"><XS>0<\/XS><XO>(-?\d+)<\/XO><YS>0<\/YS><YO>(-?\d+)<\/YO><\/UDim2>/, // เลื่อนตำแหน่งไปที่จุดกลาง
      (_m, x, y) => udim2('Position', Number(x) + w / 2, Number(y) + h / 2))
    .replace('<Properties>', '<Properties><Vector2 name="AnchorPoint"><X>0.5</X><Y>0.5</Y></Vector2>') // ขยายจากตรงกลาง
    .replace('</Properties>', '</Properties>' + item('UIScale', prop('string', 'Name', `Anim|${hover}|${click}`))); // ชื่อบอกเอฟเฟกต์
}

// Pin each top-level layer to the nearest edge or centre of the screen, scaled per device
async function buildScreen(root: SceneNode & ChildrenMixin, box: Box): Promise<string> { // สร้างหน้าจอที่ปรับตามเครื่อง
  const side = (center: number, total: number) => (center < total / 3 ? 0 : center > (total * 2) / 3 ? 1 : 0.5); // ชิดซ้าย กลาง หรือขวา
  let holders = ''; // กล่องยึดตำแหน่งทั้งหมด
  let z = 1; // ลำดับซ้อน
  for (const child of root.children) { // ทีละชิ้นบนหน้าจอ
    const b = child.absoluteBoundingBox; // กรอบของชิ้นนั้น
    if (!child.visible || !b) continue; // ข้ามที่ซ่อน
    const x = b.x - box.x; // ระยะจากซ้าย
    const y = b.y - box.y; // ระยะจากบน
    const ax = side(x + b.width / 2, box.width); // จุดยึดแนวนอน
    const ay = side(y + b.height / 2, box.height); // จุดยึดแนวตั้ง
    const props = prop('string', 'Name', esc(child.name.replace(/\[.*?\]/g, '').trim() + 'Holder')) + // ชื่อกล่อง
      `<Vector2 name="AnchorPoint"><X>${ax}</X><Y>${ay}</Y></Vector2>` + // จุดยึดของกล่อง
      `<UDim2 name="Position"><XS>${ax}</XS><XO>${Math.round(x + ax * b.width - ax * box.width)}</XO>` + // ระยะจากจุดยึดแนวนอน
      `<YS>${ay}</YS><YO>${Math.round(y + ay * b.height - ay * box.height)}</YO></UDim2>` + // ระยะจากจุดยึดแนวตั้ง
      udim2('Size', b.width, b.height) + prop('int', 'ZIndex', z++) + // ขนาดและลำดับ
      prop('float', 'BackgroundTransparency', 1); // โปร่งใส
    holders += item('Frame', props, (await convert(child, b, 1))); // ใส่ชิ้นงานในกล่อง
  }
  const fill = /\[Background\]/i.test(root.name) ? solid(root) : undefined; // เก็บพื้นหลังเมื่อใส่แท็ก
  const screen = prop('string', 'Name', `Screen|${Math.round(box.width)}|${Math.round(box.height)}`) + // ชื่อเก็บขนาดต้นแบบ
    `<UDim2 name="Size"><XS>1</XS><XO>0</XO><YS>1</YS><YO>0</YO></UDim2>` + // เต็มจอ
    prop('int', 'BorderSizePixel', 0) + prop('float', 'BackgroundTransparency', fill ? 1 - (fill.opacity ?? 1) : 1) + // พื้นหลัง
    (fill ? color('BackgroundColor3', fill.color) : ''); // สีพื้นหลัง
  return item('Frame', screen, holders); // คืนหน้าจอ
}

async function convertNode(node: SceneNode, origin: Box, z: number): Promise<string> { // แปลง layer หนึ่งตัวรวมถึงลูกทั้งหมด
  const box = node.absoluteBoundingBox; // กรอบจริงของ layer บนหน้า
  if (!node.visible || !box) return ''; // ข้าม layer ที่ซ่อนหรือไม่มีกรอบ

  const named = /\[(Frame|CanvasGroup|Canvas|ScrollingFrame|TextLabel|TextButton|TextBox|ImageLabel|ImageButton|Image)\]/i.exec(node.name)?.[1].toLowerCase(); // อ่านแท็กในชื่อ
  let tag = node.getPluginData('class').toLowerCase() || named; // ค่าที่เลือกใน plugin มาก่อนแท็กในชื่อ
  if (tag === 'image') tag = 'imagelabel'; // [Image] คือ ImageLabel
  if (tag === 'canvas') tag = 'canvasgroup'; // [Canvas] คือ CanvasGroup
  const name = node.name.replace(/\[.*?\]/g, '').trim() || node.type; // ตัดแท็กออกจากชื่อ ถ้าว่างใช้ชนิด layer
  let children: readonly SceneNode[] = 'children' in node ? node.children : []; // รายการ layer ลูก

  // Mask: layers above it are clipped inside a CanvasGroup and stay editable
  const maskIndex = children.findIndex((c) => 'isMask' in c && c.isMask && c.visible); // หาตำแหน่งของ mask ในลูก
  const mask = maskIndex >= 0 ? children[maskIndex] : undefined; // เก็บ layer ที่เป็น mask

  let props = // เริ่มรวบรวม property
    prop('string', 'Name', esc(name)) + // ชื่อ object
    udim2('Position', box.x - origin.x, box.y - origin.y) + // ตำแหน่งเทียบกับตัวแม่
    udim2('Size', box.width, box.height) + // ขนาด
    prop('int', 'ZIndex', z) + // ลำดับซ้อนหน้าหลัง
    prop('int', 'BorderSizePixel', 0); // ปิดเส้นขอบเดิมของ Roblox
  if ('rotation' in node && Math.abs(node.rotation) > 0.01 && canRotate(node)) { // วัตถุที่หมุน
    const x = box.x + box.width / 2 - node.width / 2 - origin.x; // Roblox หมุนรอบจุดกลาง
    const y = box.y + box.height / 2 - node.height / 2 - origin.y; // จุดกลางแนวตั้ง
    props = prop('string', 'Name', esc(name)) + udim2('Position', x, y) + udim2('Size', node.width, node.height) + // ขนาดก่อนหมุน
      prop('int', 'ZIndex', z) + prop('int', 'BorderSizePixel', 0) + prop('float', 'Rotation', -node.rotation); // ทิศหมุนกลับกับ Figma
  }
  const opacity = 'opacity' in node ? node.opacity : 1; // อ่านความทึบของ layer

  if (needsImage(node) || (tag === 'imagelabel' && !isContainer(node))) { // กรณีต้องส่งออกเป็นรูป
    const file = `${images.length + 1}_${name.replace(/[^\p{L}\p{N}_-]/gu, '_')}.png`; // ตั้งชื่อไฟล์ไม่ให้ซ้ำ
    images.push({ name: file, bytes: await node.exportAsync({ format: 'PNG' }) }); // สร้าง PNG แล้วเก็บไว้
    props = props.replace(esc(name), esc(file.slice(0, -4))); // ให้ชื่อ object ตรงกับชื่อไฟล์
    const cls = tag === 'imagebutton' ? 'ImageButton' : 'ImageLabel'; // เลือกว่าเป็นปุ่มรูปหรือรูปธรรมดา
    return item(cls, props + prop('float', 'BackgroundTransparency', 1) + prop('float', 'ImageTransparency', 1 - strength(node))); // คืน object รูปพื้นหลังโปร่งใส
  }

  let cls: string = CLASSES.find((c) => c.toLowerCase() === tag) ?? ''; // ใช้ชนิดที่ผู้ใช้เลือก
  if (!cls) cls = node.type === 'TEXT' ? 'TextLabel' : opacity < 1 ? 'CanvasGroup' : 'Frame'; // โหมด Auto
  if (node.type === 'TEXT' && !TEXT_CLASSES.includes(cls)) cls = 'TextLabel'; // ข้อความต้องเป็น object ที่แสดงตัวอักษรได้

  let text: TextNode | undefined = node.type === 'TEXT' ? node : undefined; // ถ้าตัวเองเป็นข้อความ ใช้ตัวเอง
  // A parent's own text is drawn underneath its children, so merge only when the text is the sole child
  if (!text && TEXT_CLASSES.includes(cls) && children.filter((c) => c.visible).length === 1) { // มีลูกเดียวจึงรวม
    text = children.find((c): c is TextNode => c.type === 'TEXT' && c.visible); // หาข้อความลูกตัวแรก
    children = children.filter((c) => c !== text); // เอาข้อความนั้นออกจากรายการลูก
  }

  const fill = node.type === 'TEXT' || node.type === 'GROUP' ? undefined : solid(node); // สีพื้น (ข้อความและ Group ไม่มี)
  const gradient = // ไล่สีพื้น
    node.type === 'TEXT' || node.type === 'GROUP' || cls === 'CanvasGroup' ? undefined : linearGradient(node); // ข้อความ Group และ CanvasGroup ไม่ใช้
  if (gradient) { // ถ้ามีไล่สี
    // UIGradient multiplies the background colour, so the base must be white // UIGradient คูณกับสีพื้น จึงต้องใช้สีขาว
    props += prop('float', 'BackgroundTransparency', 0) + color('BackgroundColor3', { r: 1, g: 1, b: 1 }); // ตั้งพื้นทึบสีขาว
  } else { // ถ้าไม่มีไล่สี
    props += prop('float', 'BackgroundTransparency', fill ? 1 - (fill.opacity ?? 1) * strength(node) : 1); // ความโปร่งใสของพื้น
    if (fill) props += color('BackgroundColor3', fill.color); // ใส่สีพื้นถ้ามี
  }
  if (cls === 'CanvasGroup') props += prop('float', 'GroupTransparency', 1 - opacity); // ความโปร่งใสทั้งกลุ่ม
  if ('clipsContent' in node) props += prop('bool', 'ClipsDescendants', node.clipsContent); // ตัดส่วนที่เกินกรอบ

  if (cls === 'ScrollingFrame') props += udim2('CanvasSize', box.width, box.height); // พื้นที่เลื่อนเท่าขนาด layer

  if (TEXT_CLASSES.includes(cls)) { // กรณีเป็น object ที่มีข้อความ
    props += prop('string', 'Text', esc(text?.characters ?? '')); // ใส่ข้อความ
    if (text) { // ถ้ามี layer ข้อความ
      const paint = solid(text); // หาสีตัวอักษร
      if (paint) props += color('TextColor3', paint.color); // ใส่สีตัวอักษร
      props += fontFace(text); // ใส่ฟอนต์
      if (text.fontSize !== figma.mixed) props += prop('float', 'TextSize', Math.min(100, Math.round(text.fontSize * TEXT_SCALE))); // ขนาดตัวอักษร
      props += prop('bool', 'TextWrapped', text.textAutoResize !== 'WIDTH_AND_HEIGHT' && text.characters.includes(' ')); // ตัดบรรทัดอัตโนมัติ
      props += prop('token', 'TextXAlignment', { LEFT: 0, RIGHT: 1, CENTER: 2, JUSTIFIED: 0 }[text.textAlignHorizontal]); // จัดแนวนอน
      props += prop('token', 'TextYAlignment', { TOP: 0, CENTER: 1, BOTTOM: 2 }[text.textAlignVertical]); // จัดแนวตั้ง
    }
  }

  const background = await imageBackground(node); // รูปพื้นหลังของ layer ที่มีลูก
  let inner = background + corner(node) + (node.type === 'GROUP' ? '' : uiStroke(node)) + // สร้างมุมมนและเส้นขอบ (Group ไม่มีเส้นขอบ)
    (gradient ? uiGradient(gradient, /\[Move\]/i.test(node.name) ? 'MoveGradient' : 'UIGradient') : ''); // ต่อด้วยไล่สี
  const clip = mask?.absoluteBoundingBox ?? null; // กรอบของ mask
  let below = ''; // ลูกที่อยู่ใต้ mask ไม่ถูกตัด
  let above = ''; // ลูกที่อยู่เหนือ mask ถูกตัด
  let i = 1; // ลำดับ ZIndex เริ่มที่ 1
  for (const [index, child] of children.entries()) { // วนลูกทีละตัว
    if (child === mask) continue; // ตัว mask ไม่ต้องวาด
    if (clip && index > maskIndex) above += await convert(child, clip, i++); // ตำแหน่งเทียบกับ mask
    else below += await convert(child, box, i++); // ตำแหน่งเทียบกับตัวแม่
  }
  if (mask && clip) { // ถ้ามี mask
    above = item('CanvasGroup', // ครอบด้วย CanvasGroup
      prop('string', 'Name', 'Mask') + // ชื่อ Mask
      udim2('Position', clip.x - box.x, clip.y - box.y) + // ตำแหน่งของ mask
      udim2('Size', clip.width, clip.height) + // ขนาดของ mask
      prop('int', 'ZIndex', maskIndex + 1) + // อยู่เหนือ layer ใต้ mask
      prop('int', 'BorderSizePixel', 0) + // ไม่มีเส้นขอบ
      prop('float', 'BackgroundTransparency', 1), // พื้นโปร่งใส
      corner(mask) + above); // ใส่มุมมนของ mask และลูก
  }
  inner += below + above; // รวมลูกเข้ากับของตกแต่ง
  return item(cls, props, inner); // คืน object ที่สมบูรณ์
}

figma.ui.onmessage = async (msg: { type: string; value?: string; key?: string }) => { // รับข้อความจาก ui.html
  if (msg.type === 'set-anim') { // ผู้ใช้เลือกเอฟเฟกต์
    for (const n of figma.currentPage.selection) n.setPluginData(msg.key ?? 'hover', msg.value ?? ''); // บันทึกลง layer
  }
  if (msg.type === 'ready') void sendPreview(); // แสดงภาพครั้งแรก
  if (msg.type === 'ready') sendSelection(); // UI พร้อมแล้ว ส่งข้อมูลครั้งแรก
  if (msg.type === 'set-class') { // ผู้ใช้เปลี่ยนชนิด
    for (const n of figma.currentPage.selection) { // ทำทีละ layer ที่เลือก
      n.setPluginData('class', msg.value ?? ''); // บันทึกชนิดลง layer
      const base = n.name.replace(/\s*\[(Frame|CanvasGroup|Canvas|ScrollingFrame|TextLabel|TextButton|TextBox|ImageLabel|ImageButton|Image)\]/gi, '').trim(); // ลบแท็กเก่าออกจากชื่อ
      n.name = msg.value ? `${base} [${msg.value}]` : base; // เติมแท็กใหม่ ถ้า Auto ไม่เติม
    }
    sendSelection(); // ส่งชื่อใหม่กลับไปแสดง
  }
  if (msg.type !== 'export') return; // ต่อจากนี้เฉพาะคำสั่ง export
  const root = figma.currentPage.selection[0]; // เอา layer แรกที่เลือก
  if (!root || !root.absoluteBoundingBox) { // ถ้าไม่ได้เลือกอะไร
    figma.notify('เลือก Frame ที่ต้องการ export ก่อน'); // แจ้งเตือนผู้ใช้
    return; // หยุดทำงาน
  }
  images.length = 0; // ล้างรูปจากรอบก่อน
  refId = 0; // เริ่มนับรหัสใหม่
  try { // ลองแปลง
    const body = 'children' in root ? await buildScreen(root, root.absoluteBoundingBox) : await convert(root, root.absoluteBoundingBox, 1); // แปลงทั้งหน้าจอ // แปลง layer ที่เลือกทั้งหมด
    const gui = item('ScreenGui', // ครอบด้วย ScreenGui
      prop('string', 'Name', 'WarpUI') + prop('token', 'ZIndexBehavior', 1),
      body + item('LocalScript', prop('string', 'Name', 'WarpUIAnimator') + // สคริปต์ขยับสี
        `<ProtectedString name="Source"><![CDATA[${ANIMATOR}]]></ProtectedString>`)); // ตั้งชื่อและวิธีเรียง ZIndex
    figma.ui.postMessage({ type: 'done', xml: `<roblox version="4">${gui}</roblox>`, images }); // ส่ง XML และรูปกลับไปที่ UI
  } catch (e) { // ถ้าเกิดข้อผิดพลาด
    figma.notify(`Export ไม่สำเร็จ: ${String(e)}`, { error: true }); // แจ้งข้อความผิดพลาด
  }
};