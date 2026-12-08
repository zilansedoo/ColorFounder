/* =========================================================
   Renk Tarifi
   1) Resim sekmeleri
   2) Boyalarım kutusu
   3) Resimden renk seçme ve karışım formülü
   ========================================================= */


/* =========================================================
   AYARLAR
   ========================================================= */
const MAX_PARTS = 8;       // bir formülde en fazla toplam kaç parça
const MAX_PIGMENTS = 5;    // bir formülde en fazla kaç farklı boya
const MIX_OFFSET = 12;     // karışım hesabında logaritmanın sıfıra düşmesini önler
const SAMPLE_SIZE = 5;     // tıklanan noktanın çevresinden okunan karenin kenarı (piksel)
const WEAK_MATCH = 50;     // karışım bu farktan uzaksa "başka boya al" önerisi çıkar
const MIN_GAIN = 10;       // öneri, farkı en az bu kadar azaltmalı

const PAINT_TYPES = ["Akrilik", "Yağlı boya"];

const PAINTS = [
  { id: "white",      name: "Beyaz",       hex: "#f5f5f0" },
  { id: "black",      name: "Siyah",       hex: "#000000" },
  { id: "red",        name: "Kırmızı",     hex: "#c81e23" },
  { id: "yellow",     name: "Sarı",        hex: "#fac814" },
  { id: "blue",       name: "Mavi",        hex: "#1f4fb0" },
  { id: "lightblue",  name: "Açık mavi",   hex: "#5aa0dc" },
  { id: "green",      name: "Yeşil",       hex: "#1e8c3c" },
  { id: "lightgreen", name: "Açık yeşil",  hex: "#82c846" },
  { id: "orange",     name: "Turuncu",     hex: "#f08020" },
  { id: "purple",     name: "Mor",         hex: "#6a2a8c" },
  { id: "brown",      name: "Kahverengi",  hex: "#5a3a22" },
  { id: "pink",       name: "Pembe",       hex: "#f08cb4" }
].map(paint => ({ ...paint, rgb: hexToRgb(paint.hex) }));

/* =========================================================
   SAYFA ELEMANLARI
   ========================================================= */
const $ = id => document.getElementById(id);

const imageInput = $("imageInput");
const previewImg = $("previewImg");
const content = $("content");
const tabsBox = $("tabs");
const newTabBtn = $("newTab");
const closeBtn = $("closeBtn");

const typeChips = $("typeChips");
const paintChips = $("paintChips");
const paintHint = $("paintHint");

const hoverTip = $("hoverTip");
const tipSwatch = $("tipSwatch");
const tipText = $("tipText");
const cardGrid = $("cardGrid");
const emptyNote = $("emptyNote");
const mlInput = $("mlInput");

// Resimden renk okumak için küçük bir tuval
const sampleCanvas = document.createElement("canvas");
const sampleCtx = sampleCanvas.getContext("2d", { willReadFrequently: true });


/* =========================================================
   DURUM (state)
   ========================================================= */
let images = [];            // her eleman: { name, image }
let activeIndex = -1;       // açık sekmenin sırası (-1 = hiç resim yok)
let selectedImage = null;   // o an açık olan resim

let paintType = PAINT_TYPES[0];   // seçili boya türü
let myPaints = [];                // seçili boyaların id'leri

let pickedColors = [];      // resimden seçilen renkler: [r, g, b]
let comboCache = null;      // elindeki boyalarla yapılabilecek tüm karışımlar
let candidateCache = {};    // elindekilere bir boya daha eklenirse yapılabilecek karışımlar
let tipFlashUntil = 0;      // "eklendi" yazısının görüneceği son an


/* =========================================================
   1) RESİM SEKMELERİ
   ========================================================= */

// Dosyadan yeni bir resim yükleyip yeni sekme olarak açar
function addImage(file) {
  const image = new Image();

  image.onload = () => {
    images.push({ name: file.name, image });
    activeIndex = images.length - 1;
    render();
  };
  image.src = URL.createObjectURL(file);
}

// Verilen sıradaki sekmeyi açar
function selectImage(index) {
  activeIndex = index;
  render();
}

// Açık olan resmi kapatır, yerine yanındaki sekme açılır
function closeActiveImage() {
  if (activeIndex === -1) return;

  URL.revokeObjectURL(images[activeIndex].image.src);   // hafızayı boşalt
  images.splice(activeIndex, 1);
  activeIndex = images.length ? Math.min(activeIndex, images.length - 1) : -1;

  render();
}

function render() {
  drawTabs();
  drawPreview();
}

// Resmi göster; resim yoksa kocaman "Resim seç" ekranına dön
function drawPreview() {
  selectedImage = activeIndex === -1 ? null : images[activeIndex].image;

  if (selectedImage) {
    previewImg.src = selectedImage.src;
  } else {
    previewImg.removeAttribute("src");
  }

  previewImg.hidden = !selectedImage;
  content.classList.toggle("empty", !selectedImage);   // resim varsa yazı resmin altına kayar
}

// Sekmeleri baştan çiz
function drawTabs() {
  // Henüz resim yoksa boş bir "Yeni sekme" göster
  if (images.length === 0) {
    tabsBox.replaceChildren(createTab("Yeni sekme", null, true, null));
    return;
  }

  tabsBox.replaceChildren(...images.map((item, i) =>
    createTab(item.name, item.image.src, i === activeIndex, () => selectImage(i))
  ));

  // Açık sekme görünür kalsın
  tabsBox.querySelector(".active").scrollIntoView({ inline: "nearest", block: "nearest" });
}

// Tek bir sekme elemanı: küçük resim + dosya adı
function createTab(title, iconSrc, isActive, onClick) {
  const tab = document.createElement("button");
  tab.className = "tab" + (isActive ? " active" : "");
  tab.title = title;
  tab.onclick = onClick;

  const icon = document.createElement(iconSrc ? "img" : "span");
  icon.className = "tab-icon";
  if (iconSrc) icon.src = iconSrc;

  const label = document.createElement("span");
  label.className = "tab-title";
  label.textContent = title;

  tab.append(icon, label);
  return tab;
}


/* =========================================================
   2) BOYALARIM KUTUSU
   ========================================================= */

// Rengi seçilmişse çıkarır, seçili değilse ekler
function togglePaint(id) {
  myPaints = myPaints.includes(id)
    ? myPaints.filter(paintId => paintId !== id)
    : [...myPaints, id];

  resetMixCache();   // karışım listeleri yeniden hesaplansın
  renderPaintBox();
  renderResults();
}

function renderPaintBox() {
  typeChips.replaceChildren(...PAINT_TYPES.map(type =>
    createChip(type, null, type === paintType, () => {
      paintType = type;
      renderPaintBox();
    })
  ));

  paintChips.replaceChildren(...PAINTS.map(paint =>
    createChip(paint.name, paint.hex, myPaints.includes(paint.id), () => togglePaint(paint.id))
  ));

  paintHint.textContent = getPaintHint();
}

// Tek bir buton (hex verilirse solunda renk karesi olur)
function createChip(label, hex, isOn, onClick) {
  const chip = document.createElement("button");
  chip.type = "button";
  chip.className = "chip" + (isOn ? " on" : "");
  chip.onclick = onClick;

  if (hex) {
    const swatch = document.createElement("span");
    swatch.className = "swatch";
    swatch.style.background = hex;
    chip.append(swatch);
  }

  const text = document.createElement("span");
  text.textContent = label;
  chip.append(text);

  return chip;
}

// Altta görünen kısa bilgi: kaç renk seçili, beyaz/siyah eksik mi
function getPaintHint() {
  if (myPaints.length === 0) return "Henüz renk seçmedin. Elindeki tüplere tıkla.";

  const notes = [`${myPaints.length} renk seçili.`];
  if (!myPaints.includes("white")) notes.push("Beyaz yok: açık tonlar yapılamaz.");
  if (!myPaints.includes("black")) notes.push("Siyah yok: çok koyu tonlar yapılamaz.");

  return notes.join(" ");
}


/* =========================================================
   3) RESİMDEN RENK SEÇME
   ========================================================= */

function hexToRgb(hex) {
  return [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
}

function toHex(rgb) {
  return "#" + rgb
    .map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0"))
    .join("");
}

// Farenin üstündeki noktanın rengini döndürür (resmin dışındaysa null)
function getColorAt(event) {
  const img = selectedImage;
  if (!img) return null;

  // Resmin ekranda gerçekte çizildiği alan (kenarlarda boşluk olabilir)
  const box = previewImg.getBoundingClientRect();
  const scale = Math.min(box.width / img.naturalWidth, box.height / img.naturalHeight);
  const offsetX = (box.width - img.naturalWidth * scale) / 2;
  const offsetY = (box.height - img.naturalHeight * scale) / 2;

  // Fare konumunu resmin kendi piksel koordinatına çevir
  const x = Math.floor((event.clientX - box.left - offsetX) / scale);
  const y = Math.floor((event.clientY - box.top - offsetY) / scale);
  if (x < 0 || y < 0 || x >= img.naturalWidth || y >= img.naturalHeight) return null;

  // Tek piksel gürültülü olabilir, çevresindeki küçük karenin ortalamasını al
  const size = Math.min(SAMPLE_SIZE, img.naturalWidth, img.naturalHeight);
  const startX = Math.max(0, Math.min(img.naturalWidth - size, x - Math.floor(size / 2)));
  const startY = Math.max(0, Math.min(img.naturalHeight - size, y - Math.floor(size / 2)));

  sampleCanvas.width = size;
  sampleCanvas.height = size;
  sampleCtx.drawImage(img, startX, startY, size, size, 0, 0, size, size);
  const pixels = sampleCtx.getImageData(0, 0, size, size).data;

  const sum = [0, 0, 0];
  for (let i = 0; i < pixels.length; i += 4) {
    for (let c = 0; c < 3; c++) sum[c] += pixels[i + c];
  }
  return sum.map(v => Math.round(v / (pixels.length / 4)));
}

// Fare yanındaki küçük renk bilgisini göster
function showTip(event, rgb) {
  const flashing = Date.now() < tipFlashUntil;

  tipSwatch.style.background = toHex(rgb);
  tipText.textContent = toHex(rgb) + (flashing ? "  ✓ eklendi" : "  · çift tıkla");

  hoverTip.style.left = `${event.clientX + 16}px`;
  hoverTip.style.top = `${event.clientY + 16}px`;
  hoverTip.hidden = false;
}


/* =========================================================
   KARIŞIM HESABI
   ========================================================= */

// Boyalar ışık gibi değil pigment gibi karıştığı için ağırlıklı geometrik
// ortalama kullanıyoruz (sarı + mavi = yeşil gibi gerçek boya davranışı).
function mixColors(parts, total) {
  return [0, 1, 2].map(channel => {
    const logSum = parts.reduce((sum, { paint, amount }) =>
      sum + (amount / total) * Math.log(paint.rgb[channel] + MIX_OFFSET), 0);

    return Math.exp(logSum) - MIX_OFFSET;
  });
}

const gcd = (a, b) => (b === 0 ? a : gcd(b, a % b));

function makeCombo(chosen, amounts) {
  const parts = chosen.map((paint, i) => ({ paint, amount: amounts[i] }));
  const total = amounts.reduce((a, b) => a + b, 0);

  return { parts, total, color: mixColors(parts, total) };
}

// Verilen boyalarla yapılabilecek tüm karışımları üretir.
// requiredPaint verilirse sadece o boyayı da içeren karışımlar üretilir.
// Örnek: [{ paint: kırmızı, amount: 3 }, { paint: beyaz, amount: 1 }]
function buildCombos(paints, requiredPaint) {
  const combos = [];

  // En fazla MAX_PIGMENTS tane boya içeren her grubu dene
  function choosePaints(start, chosen) {
    if (chosen.length > 0) addAmounts(chosen, [], MAX_PARTS);
    if (chosen.length === MAX_PIGMENTS) return;

    for (let i = start; i < paints.length; i++) {
      choosePaints(i + 1, [...chosen, paints[i]]);
    }
  }

  // Her boyaya en az 1 parça vererek, toplam MAX_PARTS'ı geçmeyecek şekilde dağıt
  function addAmounts(chosen, amounts, partsLeft) {
    if (amounts.length === chosen.length) {
      // 2:2 gibi sadeleşebilen oranları atla (1:1 zaten var)
      if (amounts.reduce(gcd) === 1) combos.push(makeCombo(chosen, amounts));
      return;
    }

    const stillNeeded = chosen.length - amounts.length - 1;
    for (let amount = 1; amount <= partsLeft - stillNeeded; amount++) {
      addAmounts(chosen, [...amounts, amount], partsLeft - amount);
    }
  }

  choosePaints(0, requiredPaint ? [requiredPaint] : []);
  return combos;
}

const getSelectedPaints = () => PAINTS.filter(paint => myPaints.includes(paint.id));

// Boya seçimi değişince hesaplanmış karışım listeleri silinir
function resetMixCache() {
  comboCache = null;
  candidateCache = {};
}

// Karışımlar bir kez hesaplanır, boya seçimi değişene kadar saklanır
function getCombos() {
  if (comboCache === null) comboCache = buildCombos(getSelectedPaints(), null);
  return comboCache;
}

// Elindekilere bu boya da eklenirse yapılabilecek karışımlar
function getCandidateCombos(paint) {
  if (!candidateCache[paint.id]) candidateCache[paint.id] = buildCombos(getSelectedPaints(), paint);
  return candidateCache[paint.id];
}

// Eşleştirme için: insan gözünün algısına yakın ağırlıklı renk farkı
function colorDistance(a, b) {
  const redMean = (a[0] + b[0]) / 2;
  const dr = a[0] - b[0];
  const dg = a[1] - b[1];
  const db = a[2] - b[2];

  return (2 + redMean / 256) * dr * dr
       + 4 * dg * dg
       + (2 + (255 - redMean) / 256) * db * db;
}

// Benzerlik yazısı ve öneri için: iki renk arasındaki basit uzaklık (0 = aynı renk)
const rgbDistance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

// Seçilen renk ile karışım ne kadar yakın?
function similarityLabel(a, b) {
  const distance = rgbDistance(a, b);

  if (distance < 25) return "çok yakın";
  if (distance < 50) return "yakın";
  if (distance < 90) return "biraz farklı";
  return "uzak";
}

// Verilen karışımlar içinden hedef renge en yakınını bulur
function findBestIn(combos, rgb) {
  let best = null;
  let bestDistance = Infinity;

  for (const combo of combos) {
    const distance = colorDistance(rgb, combo.color);
    if (distance < bestDistance) {
      best = combo;
      bestDistance = distance;
    }
  }
  return best && { combo: best, distance: bestDistance };
}

// Elindeki boyalarla hedef renge en yakın karışım (hiç boya seçilmediyse null)
function findBestMix(rgb) {
  const result = findBestIn(getCombos(), rgb);
  return result ? result.combo : null;
}

// Elinde olmayan boyalar arasından, renge en çok yaklaştıranı bulur
function findBestSuggestion(rgb, currentDistance) {
  let best = null;

  for (const paint of PAINTS) {
    if (myPaints.includes(paint.id)) continue;

    const result = findBestIn(getCandidateCombos(paint), rgb);
    if (result && (!best || result.distance < best.distance)) best = { paint, ...result };
  }

  // Sadece gerçekten daha yakın oluyorsa öner
  const improved = best && rgbDistance(rgb, best.combo.color) <= currentDistance - MIN_GAIN;
  return improved ? best : null;
}


/* =========================================================
   KARTLARI ÇİZ
   ========================================================= */
function renderResults() {
  const totalMl = +mlInput.value || 10;

  cardGrid.replaceChildren(...pickedColors.map((rgb, index) => createColorCard(rgb, index, totalMl)));
  emptyNote.hidden = pickedColors.length > 0;
}

// Formül satırları: en çok kullanılan boya en üstte
function recipeHtml(combo, totalMl) {
  return combo.parts
    .slice()
    .sort((a, b) => b.amount - a.amount)
    .map(({ paint, amount }) => {
      const ml = (amount / combo.total * totalMl).toFixed(1);
      return `<li><span>${paint.name}</span>
        <span>${ml} ml <span class="parts">(${amount} parça)</span></span></li>`;
    })
    .join("");
}

// Benzerliği az olan kartın altına kırmızı öneri kutusu
function suggestionHtml(rgb, best) {
  const currentDistance = rgbDistance(rgb, best.color);
  if (currentDistance < WEAK_MATCH) return "";   // zaten yeterince yakın

  const suggestion = findBestSuggestion(rgb, currentDistance);

  if (!suggestion) {
    return `<div class="suggest">
      <p class="suggest-title">Bu renge daha yakın olacak başka bir boya yok.</p>
    </div>`;
  }

  const { paint, combo } = suggestion;

  return `<div class="suggest">
    <p class="suggest-title">Daha yakın olması için bu boyayı da al:</p>
    <div class="suggest-row">
      <span class="suggest-paint">
        <span class="swatch" style="background:${paint.hex}"></span>${paint.name}
      </span>
      <span class="suggest-result">→
        <span class="mini-swatch" style="background:${toHex(combo.color)}"></span>${similarityLabel(rgb, combo.color)}
      </span>
    </div>
  </div>`;
}

// Tek bir renk kartı
function createColorCard(rgb, index, totalMl) {
  const pickedHex = toHex(rgb);
  const best = findBestMix(rgb);

  let swatches = `<div style="background:${pickedHex}"></div>`;
  let captions = "<span>Seçilen</span>";
  let bottom = '<p class="card-note">Formül için üstteki kutudan elindeki boyaları seç.</p>';

  if (best) {
    swatches += `<div style="background:${toHex(best.color)}"></div>`;
    captions += "<span>Karışım</span>";
    bottom = `
      <p class="card-meta">Karışım ${toHex(best.color)} · benzerlik: ${similarityLabel(rgb, best.color)}</p>
      <ul class="recipe">${recipeHtml(best, totalMl)}</ul>
      ${suggestionHtml(rgb, best)}`;
  }

  const card = document.createElement("div");
  card.className = "color-card";
  card.innerHTML = `
    <div class="card-swatches">${swatches}</div>
    <div class="card-captions">${captions}</div>
    <div class="card-top">
      <span class="card-hex">${pickedHex}</span>
      <button type="button" class="card-remove" title="Kaldır">×</button>
    </div>
    <p class="card-meta">RGB ${rgb.join(", ")}</p>
    ${bottom}`;

  // × butonu kartı listeden çıkarır
  card.querySelector(".card-remove").onclick = () => {
    pickedColors.splice(index, 1);
    renderResults();
  };

  return card;
}


/* =========================================================
   OLAYLAR
   ========================================================= */

// Resim seçme
imageInput.addEventListener("change", e => {
  const file = e.target.files[0];
  if (!file) return;

  addImage(file);
  imageInput.value = "";   // aynı dosya tekrar seçilebilsin
});

newTabBtn.addEventListener("click", () => imageInput.click());
closeBtn.addEventListener("click", closeActiveImage);

// Resmin üstünde fare: renk bilgisi göster, çift tıklayınca rengi ekle
previewImg.addEventListener("mousemove", e => {
  const rgb = getColorAt(e);

  if (rgb) {
    showTip(e, rgb);
  } else {
    hoverTip.hidden = true;
  }
});

previewImg.addEventListener("mouseleave", () => {
  hoverTip.hidden = true;
});

previewImg.addEventListener("dblclick", e => {
  const rgb = getColorAt(e);
  if (!rgb) return;

  pickedColors.push(rgb);
  tipFlashUntil = Date.now() + 1200;
  showTip(e, rgb);
  renderResults();
});

mlInput.addEventListener("input", renderResults);


/* =========================================================
   SAYFA AÇILIŞI
   ========================================================= */
render();
renderPaintBox();
renderResults();