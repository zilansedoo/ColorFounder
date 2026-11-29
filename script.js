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