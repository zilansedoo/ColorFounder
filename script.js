/* =========================================================
   Resim seçme kutusu: tarayıcı sekmeleri gibi çalışır
   - Her resim ayrı bir sekmede açılır
   - "Resim seç" yeni resim ekler, "Resmi kapat" açık resmi kapatır
   ========================================================= */


/* ---------- Sayfa elemanları ---------- */
const imageInput = document.getElementById("imageInput");
const previewImg = document.getElementById("previewImg");
const content = document.getElementById("content");
const tabsBox = document.getElementById("tabs");
const newTabBtn = document.getElementById("newTab");
const closeBtn = document.getElementById("closeBtn");


/* ---------- Durum (state) ---------- */
let images = [];            // her eleman: { name, image }
let activeIndex = -1;       // açık sekmenin sırası (-1 = hiç resim yok)
let selectedImage = null;   // o an açık olan resim (sonraki adımlarda kullanılacak)


/* ---------- Resim ekle / seç / kapat ---------- */

// Dosyadan yeni bir resim yükleyip yeni sekme olarak açar
function addImage(file) {
  const image = new Image();

  image.onload = function () {
    images.push({ name: file.name, image: image });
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

  if (images.length === 0) {
    activeIndex = -1;                                    // hiç resim kalmadı
  } else {
    activeIndex = Math.min(activeIndex, images.length - 1);
  }

  render();
}


/* ---------- Ekranı durumdan çiz ---------- */
function render() {
  drawTabs();
  drawPreview();
}

// Resmi göster; resim yoksa kocaman "Resim seç" ekranına dön
function drawPreview() {
  if (activeIndex === -1) {
    selectedImage = null;
    previewImg.hidden = true;
    previewImg.removeAttribute("src");
    content.classList.add("empty");
    return;
  }

  selectedImage = images[activeIndex].image;
  previewImg.src = selectedImage.src;
  previewImg.hidden = false;
  content.classList.remove("empty");   // yazı resmin altına kayar
}

// Sekmeleri baştan çiz
function drawTabs() {
  tabsBox.innerHTML = "";

  // Henüz resim yoksa boş bir "Yeni sekme" göster
  if (images.length === 0) {
    tabsBox.appendChild(createTab("Yeni sekme", null, true, null));
    return;
  }

  images.forEach(function (item, i) {
    const tab = createTab(item.name, item.image.src, i === activeIndex, function () {
      selectImage(i);
    });
    tabsBox.appendChild(tab);
  });

  // Açık sekme görünür kalsın
  tabsBox.querySelector(".active").scrollIntoView({ inline: "nearest", block: "nearest" });
}

// Tek bir sekme elemanı oluşturur
function createTab(title, iconSrc, isActive, onClick) {
  const tab = document.createElement("button");
  tab.className = "tab" + (isActive ? " active" : "");
  tab.title = title;

  const icon = document.createElement(iconSrc ? "img" : "span");
  icon.className = "tab-icon";
  if (iconSrc) icon.src = iconSrc;

  const label = document.createElement("span");
  label.className = "tab-title";
  label.textContent = title;

  tab.appendChild(icon);
  tab.appendChild(label);

  if (onClick) tab.onclick = onClick;
  return tab;
}


/* ---------- Olaylar ---------- */
imageInput.addEventListener("change", function (e) {
  const file = e.target.files[0];
  if (!file) return;

  addImage(file);
  imageInput.value = "";   // aynı dosya tekrar seçilebilsin
});

newTabBtn.addEventListener("click", function () {
  imageInput.click();
});

closeBtn.addEventListener("click", closeActiveImage);


/* Sayfa açılınca ilk ekranı çiz */
render();








/* =========================================================
   Boyalarım kutusu: kullanıcının elindeki boya türü ve renkler
   ========================================================= */

/* ---------- Seçilebilecek boya türleri ve renkler ---------- */
const PAINT_TYPES = ["Akrilik", "Yağlı boya"];

const PAINTS = [
  { id: "white",    name: "Titanyum beyazı",   hex: "#f5f5f0" },
  { id: "black",    name: "Siyah",             hex: "#19191c" },
  { id: "red",      name: "Kırmızı",           hex: "#c81e23" },
  { id: "crimson",  name: "Koyu kırmızı",      hex: "#8c1432" },
  { id: "yellow",   name: "Sarı",              hex: "#fac814" },
  { id: "lemon",    name: "Limon sarısı",      hex: "#f0e13c" },
  { id: "ultra",    name: "Ultramarin mavi",   hex: "#1e32a0" },
  { id: "cyan",     name: "Turkuaz mavi",      hex: "#0a8fb0" },
  { id: "green",    name: "Yeşil",             hex: "#147846" },
  { id: "orange",   name: "Turuncu",           hex: "#f08020" },
  { id: "purple",   name: "Mor",               hex: "#6a2a8c" },
  { id: "brown",    name: "Kahverengi",        hex: "#5a3a22" }
];


/* ---------- Durum (sonraki adımlarda tarif hesabında kullanılacak) ---------- */
let paintType = PAINT_TYPES[0];   // seçili boya türü
let myPaints = [];                // seçili renklerin id'leri


/* ---------- Sayfa elemanları ---------- */
const typeChips = document.getElementById("typeChips");
const paintChips = document.getElementById("paintChips");
const paintHint = document.getElementById("paintHint");


/* ---------- Seçim işlemleri ---------- */
function selectPaintType(type) {
  paintType = type;
  renderPaintBox();
}

// Rengi seçilmişse çıkarır, seçili değilse ekler
function togglePaint(id) {
  const index = myPaints.indexOf(id);

  if (index === -1) {
    myPaints.push(id);
  } else {
    myPaints.splice(index, 1);
  }
  resetMixCache();   // karışım listeleri yeniden hesaplansın

  renderPaintBox();
  renderResults();
}


/* ---------- Kutuyu çiz ---------- */
function renderPaintBox() {
  typeChips.innerHTML = "";
  paintChips.innerHTML = "";

  PAINT_TYPES.forEach(function (type) {
    const chip = createChip(type, null, type === paintType, function () {
      selectPaintType(type);
    });
    typeChips.appendChild(chip);
  });

  PAINTS.forEach(function (paint) {
    const chip = createChip(paint.name, paint.hex, myPaints.includes(paint.id), function () {
      togglePaint(paint.id);
    });
    paintChips.appendChild(chip);
  });

  paintHint.textContent = getPaintHint();
}

// Tek bir buton oluşturur (hex verilirse solunda renk karesi olur)
function createChip(label, hex, isOn, onClick) {
  const chip = document.createElement("button");
  chip.type = "button";
  chip.className = "chip" + (isOn ? " on" : "");
  chip.onclick = onClick;

  if (hex) {
    const swatch = document.createElement("span");
    swatch.className = "swatch";
    swatch.style.background = hex;
    chip.appendChild(swatch);
  }

  const text = document.createElement("span");
  text.textContent = label;
  chip.appendChild(text);

  return chip;
}

// Altta görünen kısa bilgi: kaç renk seçili, beyaz/siyah eksik mi
function getPaintHint() {
  if (myPaints.length === 0) {
    return "Henüz renk seçmedin. Elindeki tüplere tıkla.";
  }

  const notes = [myPaints.length + " renk seçili."];

  if (!myPaints.includes("white")) {
    notes.push("Beyaz yok: açık tonlar yapılamaz.");
  }
  if (!myPaints.includes("black")) {
    notes.push("Siyah yok: çok koyu tonlar yapılamaz.");
  }

  return notes.join(" ");
}


/* Sayfa açılınca kutuyu çiz */
renderPaintBox();



/* =========================================================
   Seçilen renkler: resimde çift tıklanan noktanın rengi ve karışım formülü
   ========================================================= */

/* ---------- Ayarlar ---------- */
const MAX_PARTS = 8;       // bir formülde en fazla toplam kaç parça
const MAX_PIGMENTS = 4;    // bir formülde en fazla kaç farklı boya
const MIX_OFFSET = 12;     // karışım hesabında sıfıra bölmeyi önlemek için
const SAMPLE_SIZE = 5;     // tıklanan noktanın çevresinden kaç piksellik kare okunsun
const WEAK_MATCH = 50;     // bu farktan uzaksa "başka boya ekle" önerisi çıkar

/* ---------- Durum ---------- */
let pickedColors = [];     // resimden seçilen renkler: [r, g, b]
let comboCache = null;     // elindeki boyalarla yapılabilecek tüm karışımlar
let candidateCache = {};   // elindekilere bir boya daha eklenirse yapılabilecek karışımlar
let tipFlashUntil = 0;     // "eklendi" yazısının görüneceği son an


/* ---------- Sayfa elemanları ---------- */
const hoverTip = document.getElementById("hoverTip");
const tipSwatch = document.getElementById("tipSwatch");
const tipText = document.getElementById("tipText");
const cardGrid = document.getElementById("cardGrid");
const emptyNote = document.getElementById("emptyNote");
const mlInput = document.getElementById("mlInput");

// Resimden renk okumak için küçük bir tuval
const sampleCanvas = document.createElement("canvas");
const sampleCtx = sampleCanvas.getContext("2d", { willReadFrequently: true });


/* ---------- Renk yardımcıları ---------- */
function hexToRgb(hex) {
  return [1, 3, 5].map(function (i) {
    return parseInt(hex.slice(i, i + 2), 16);
  });
}

function toHex(rgb) {
  return "#" + rgb.map(function (value) {
    const v = Math.max(0, Math.min(255, Math.round(value)));
    return v.toString(16).padStart(2, "0");
  }).join("");
}

// Boyaların renk kodlarını hesaplamada kullanmak için sayıya çevir
PAINTS.forEach(function (paint) {
  paint.rgb = hexToRgb(paint.hex);
});


/* ---------- Resimde fare ile renk okuma ---------- */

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
  const count = pixels.length / 4;
  for (let i = 0; i < pixels.length; i += 4) {
    sum[0] += pixels[i];
    sum[1] += pixels[i + 1];
    sum[2] += pixels[i + 2];
  }
  return sum.map(function (v) { return Math.round(v / count); });
}

// Fare yanındaki küçük renk bilgisini göster
function showTip(event, rgb) {
  const flashing = Date.now() < tipFlashUntil;

  tipSwatch.style.background = toHex(rgb);
  tipText.textContent = toHex(rgb) + (flashing ? "  ✓ eklendi" : "  · çift tıkla");

  hoverTip.style.left = (event.clientX + 16) + "px";
  hoverTip.style.top = (event.clientY + 16) + "px";
  hoverTip.hidden = false;
}

previewImg.addEventListener("mousemove", function (e) {
  const rgb = getColorAt(e);
  if (rgb) {
    showTip(e, rgb);
  } else {
    hoverTip.hidden = true;
  }
});

previewImg.addEventListener("mouseleave", function () {
  hoverTip.hidden = true;
});

// Çift tıklayınca o noktanın rengi listeye eklenir
previewImg.addEventListener("dblclick", function (e) {
  const rgb = getColorAt(e);
  if (!rgb) return;

  pickedColors.push(rgb);
  tipFlashUntil = Date.now() + 1200;
  showTip(e, rgb);
  renderResults();
});

mlInput.addEventListener("input", renderResults);


/* ---------- Karışım hesabı ---------- */

// Boyalar ışık gibi değil pigment gibi karıştığı için ağırlıklı geometrik
// ortalama kullanıyoruz (sarı + mavi = yeşil gibi gerçek boya davranışı).
function mixColors(parts, total) {
  return [0, 1, 2].map(function (channel) {
    let logSum = 0;

    parts.forEach(function (part) {
      const weight = part.amount / total;
      logSum += weight * Math.log(part.paint.rgb[channel] + MIX_OFFSET);
    });

    return Math.exp(logSum) - MIX_OFFSET;
  });
}

function gcd(a, b) {
  return b === 0 ? a : gcd(b, a % b);
}

// Verilen boyalarla yapılabilecek tüm karışımları üretir.
// requiredPaint verilirse sadece o boyayı da içeren karışımlar üretilir.
// Örnek: [{ paint: kırmızı, amount: 3 }, { paint: beyaz, amount: 1 }]
function buildCombos(paints, requiredPaint) {
    const combos = [];

  // En fazla MAX_PIGMENTS tane boya içeren her grubu dene
  function choosePaints(start, chosen) {
    if (chosen.length > 0) addAmounts(chosen);
    if (chosen.length === MAX_PIGMENTS) return;

    for (let i = start; i < paints.length; i++) {
      chosen.push(paints[i]);
      choosePaints(i + 1, chosen);
      chosen.pop();
    }
  }

  // Seçilen grup için tüm parça miktarlarını dene
  function addAmounts(chosen) {
    const amounts = [];

    function fill(position, partsLeft) {
      if (position === chosen.length) {
        // 2:2 gibi sadeleşebilen oranları atla (1:1 zaten var)
        if (amounts.reduce(gcd) === 1) {
          combos.push(makeCombo(chosen, amounts));
        }
        return;
      }

      const stillNeeded = chosen.length - position - 1;
      for (let amount = 1; amount <= partsLeft - stillNeeded; amount++) {
        amounts.push(amount);
        fill(position + 1, partsLeft - amount);
        amounts.pop();
      }
    }

    fill(0, MAX_PARTS);
  }

  choosePaints(0, requiredPaint ? [requiredPaint] : []);  return combos;
}

function makeCombo(chosen, amounts) {
  const parts = chosen.map(function (paint, i) {
    return { paint: paint, amount: amounts[i] };
  });
  const total = amounts.reduce(function (a, b) { return a + b; }, 0);

  return { parts: parts, total: total, color: mixColors(parts, total) };
}


// İnsan gözünün algısına yakın ağırlıklı renk farkı
function colorDistance(a, b) {
  const redMean = (a[0] + b[0]) / 2;
  const dr = a[0] - b[0];
  const dg = a[1] - b[1];
  const db = a[2] - b[2];

  return (2 + redMean / 256) * dr * dr
       + 4 * dg * dg
       + (2 + (255 - redMean) / 256) * db * db;
}

// Hedef renge en yakın karışımı bulur (hiç boya seçilmediyse null)
function findBestMix(rgb) {
  let best = null;
  let bestDistance = Infinity;

  getCombos().forEach(function (combo) {
    const distance = colorDistance(rgb, combo.color);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = combo;
    }
  });

  return best;
}



/* ---------- Eksik boya önerisi ---------- */

function getSelectedPaints() {
  return PAINTS.filter(function (p) { return myPaints.includes(p.id); });
}

// Boya seçimi değişince hesaplanmış karışım listeleri silinir
function resetMixCache() {
  comboCache = null;
  candidateCache = {};
}

// İki renk arasındaki basit uzaklık (0 = aynı renk)
function rgbDistance(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

// Verilen karışımlar içinden hedef renge en yakınını bulur
function findBestIn(combos, rgb) {
  let best = null;
  let bestDistance = Infinity;

  combos.forEach(function (combo) {
    const distance = colorDistance(rgb, combo.color);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = combo;
    }
  });

  return best ? { combo: best, distance: bestDistance } : null;
}

// Elindekilere bu boya da eklenirse yapılabilecek karışımlar
function getCandidateCombos(paint) {
  if (!candidateCache[paint.id]) {
    candidateCache[paint.id] = buildCombos(getSelectedPaints(), paint);
  }
  return candidateCache[paint.id];
}

// Elinde olmayan boyalar arasından, renge en çok yaklaştıranı bulur
function findBestSuggestion(rgb, currentDistance) {
  let best = null;

  PAINTS.forEach(function (paint) {
    if (myPaints.includes(paint.id)) return;

    const result = findBestIn(getCandidateCombos(paint), rgb);
    if (result && (best === null || result.distance < best.distance)) {
      best = { paint: paint, combo: result.combo, distance: result.distance };
    }
  });

  // Sadece gerçekten daha yakın oluyorsa öner
  if (best && rgbDistance(rgb, best.combo.color) <= currentDistance - 10) {
    return best;
  }
  return null;
}

// Benzerliği az olan kartın altına kırmızı öneri kutusu
function suggestionHtml(rgb, best) {
  const currentDistance = rgbDistance(rgb, best.color);
  if (currentDistance < WEAK_MATCH) return "";   // zaten yeterince yakın

  const suggestion = findBestSuggestion(rgb, currentDistance);

  if (!suggestion) {
    return '<div class="suggest"><p class="suggest-title">' +
           'Bu renge daha yakın olacak başka bir boya yok.</p></div>';
  }

  const newColor = suggestion.combo.color;

  return '<div class="suggest">' +
    '<p class="suggest-title">Daha yakın olması için bu boyayı da al:</p>' +
    '<div class="suggest-row">' +
      '<span class="suggest-paint">' +
        '<span class="swatch" style="background:' + suggestion.paint.hex + '"></span>' +
        suggestion.paint.name +
      '</span>' +
      '<span class="suggest-result">→ ' +
        '<span class="mini-swatch" style="background:' + toHex(newColor) + '"></span>' +
        similarityLabel(rgb, newColor) +
      '</span>' +
    '</div>' +
  '</div>';
}
/* ---------- Kartları çiz ---------- */
function renderResults() {
  const totalMl = +mlInput.value || 10;

  cardGrid.innerHTML = "";
  emptyNote.hidden = pickedColors.length > 0;

  pickedColors.forEach(function (rgb, index) {
    cardGrid.appendChild(createColorCard(rgb, index, totalMl));
  });
}

// Formül satırları: en çok kullanılan boya en üstte
function recipeHtml(combo, totalMl) {
  return combo.parts
    .slice()
    .sort(function (a, b) { return b.amount - a.amount; })
    .map(function (part) {
      const ml = (part.amount / combo.total * totalMl).toFixed(1);
      return '<li><span>' + part.paint.name + '</span>' +
             '<span>' + ml + ' ml <span class="parts">(' + part.amount + ' parça)</span></span></li>';
    })
    .join("");
}

// Tek bir renk kartı
function createColorCard(rgb, index, totalMl) {
  const pickedHex = toHex(rgb);
  const best = findBestMix(rgb);

  let swatches = '<div style="background:' + pickedHex + '"></div>';
  let captions = "<span>Seçilen</span>";
  let bottom = '<p class="card-note">Formül için üstteki kutudan elindeki boyaları seç.</p>';

  if (best) {
    swatches += '<div style="background:' + toHex(best.color) + '"></div>';
    captions += "<span>Karışım</span>";
    bottom =
      '<p class="card-meta">Karışım ' + toHex(best.color) +
      ' · benzerlik: ' + similarityLabel(rgb, best.color) + '</p>' +
      '<ul class="recipe">' + recipeHtml(best, totalMl) + '</ul>' +
      suggestionHtml(rgb, best);  }

  const card = document.createElement("div");
  card.className = "color-card";
  card.innerHTML =
    '<div class="card-swatches">' + swatches + '</div>' +
    '<div class="card-captions">' + captions + '</div>' +
    '<div class="card-top">' +
      '<span class="card-hex">' + pickedHex + '</span>' +
      '<button type="button" class="card-remove" title="Kaldır">×</button>' +
    '</div>' +
    '<p class="card-meta">RGB ' + rgb.join(", ") + '</p>' +
    bottom;

  // × butonu kartı listeden çıkarır
  card.querySelector(".card-remove").onclick = function () {
    pickedColors.splice(index, 1);
    renderResults();
  };

  return card;
}


/* Sayfa açılınca alt kutuyu çiz */
renderResults();