const SUPABASE_URL = "https://ypfywhteetwqikkbymis.supabase.co";
const SUPABASE_KEY = "sb_publishable_YizDtTQw5U1KrHeGbfNSPQ_U-lQxFRS";

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

const girisEkrani = document.getElementById("giris-ekrani");
const panelEkrani = document.getElementById("panel-ekrani");
const girisForm = document.getElementById("giris-form");
const hataMesaji = document.getElementById("hata-mesaji");
const kullaniciEmail = document.getElementById("kullanici-email");
const cikisBtn = document.getElementById("cikis-btn");
const isEmriForm = document.getElementById("is-emri-form");

// Sayfa açılınca zaten giriş yapılmış mı diye kontrol et
async function oturumKontrol() {
  const { data: { session } } = await supabaseClient.auth.getSession();
  if (session) {
    if (await adminMi(session.user)) {
      panelGoster(session.user.email);
    }
  }
}

function panelGoster(email) {
  girisEkrani.style.display = "none";
  panelEkrani.style.display = "block";
  kullaniciEmail.textContent = email;
  isEmirleriGetir();
  ekibiYonetGetir();
  calisanlariYukle();
}

async function adminMi(user) {
  const bolum = user.user_metadata && user.user_metadata.bolum;
  if (bolum) {
    // Bu bir bölüm hesabı, admin paneline giremez
    await supabaseClient.auth.signOut();
    hataMesaji.textContent = "Bu hesap admin paneline giremez. Lütfen sitedeki 'İş Emirleri' sayfasını kullanın.";
    return false;
  }
  return true;
}

async function isEmirleriGetir() {
  const { data, error } = await supabaseClient
    .from("is_emirleri")
    .select("*")
    .order("created_at", { ascending: false });

  const liste = document.getElementById("is-emri-listesi");
  liste.innerHTML = "";

  if (error) {
    liste.innerHTML = "<p>Hata: " + error.message + "</p>";
    return;
  }

  data.forEach((is) => {
    const kutu = document.createElement("div");
    kutu.className = "is-emri-karti";
    kutu.innerHTML = `
      <strong>${is.baslik}</strong> — ${is.atanan_kisi || "atanmamış"}<br>
      <span>${is.aciklama || ""}</span><br>
      <small class="meta-satir">${is.veren_kisi ? "Veren: " + is.veren_kisi : ""} ${is.bitis_tarihi ? "· Bitiş: " + is.bitis_tarihi : ""}</small><br>
      <select data-id="${is.id}" class="durum-secim">
        <option value="beklemede" ${is.durum === "beklemede" ? "selected" : ""}>Beklemede</option>
        <option value="devam ediyor" ${is.durum === "devam ediyor" ? "selected" : ""}>Devam Ediyor</option>
        <option value="tamamlandi" ${is.durum === "tamamlandi" ? "selected" : ""}>Tamamlandı</option>
      </select>
      <button data-id="${is.id}" class="sil-btn">Sil</button>
    `;
    liste.appendChild(kutu);
  });

  // Durum değiştirilince güncelle
  document.querySelectorAll(".durum-secim").forEach((secim) => {
    secim.addEventListener("change", async (e) => {
      const id = e.target.dataset.id;
      await supabaseClient.from("is_emirleri").update({ durum: e.target.value }).eq("id", id);
    });
  });

  // Sil butonuna basılınca kaydı sil
  document.querySelectorAll(".sil-btn").forEach((btn) => {
    btn.addEventListener("click", async (e) => {
      const id = e.target.dataset.id;
      await supabaseClient.from("is_emirleri").delete().eq("id", id);
      isEmirleriGetir();
    });
  });
}

// Yeni iş emri ekleme formu
isEmriForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const baslik = document.getElementById("baslik").value;
  const aciklama = document.getElementById("aciklama").value;
  const atanan = document.getElementById("atanan-secim").value;
  const veren = document.getElementById("veren").value;
  const bitis = document.getElementById("bitis").value;

  await supabaseClient.from("is_emirleri").insert({
    baslik: baslik,
    aciklama: aciklama,
    atanan_kisi: atanan,
    atanan_bolum: bolumSecim.value,
    veren_kisi: veren,
    bitis_tarihi: bitis || null,
  });

  isEmriForm.reset();
  bolumSecim.value = "";
  atananSecim.innerHTML = '<option value="">Önce bölüm seç</option>';
  isEmirleriGetir();
});

// ---- EKİP YÖNETİMİ ----
const ekipForm = document.getElementById("ekip-form");

async function ekibiYonetGetir() {
  const { data, error } = await supabaseClient
    .from("ekip")
    .select("*")
    .order("sira", { ascending: true });

  const liste = document.getElementById("ekip-yonetim-listesi");
  liste.innerHTML = "";

  if (error) {
    liste.innerHTML = "<p>Hata: " + error.message + "</p>";
    return;
  }

  data.forEach((kisi) => {
    const kutu = document.createElement("div");
    kutu.className = "is-emri-karti";
    kutu.innerHTML = `
      <strong>${kisi.ad_soyad}</strong> — ${kisi.unvan || ""}
      <button data-id="${kisi.id}" class="ekip-sil-btn">Sil</button>
    `;
    liste.appendChild(kutu);
  });

  document.querySelectorAll(".ekip-sil-btn").forEach((btn) => {
    btn.addEventListener("click", async (e) => {
      const id = e.target.dataset.id;
      await supabaseClient.from("ekip").delete().eq("id", id);
      ekibiYonetGetir();
    });
  });
}

ekipForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const ad = document.getElementById("ekip-ad").value;
  const unvan = document.getElementById("ekip-unvan").value;

  const { data: mevcut } = await supabaseClient.from("ekip").select("sira").order("sira", { ascending: false }).limit(1);
  const yeniSira = mevcut && mevcut.length ? mevcut[0].sira + 1 : 1;

  await supabaseClient.from("ekip").insert({ ad_soyad: ad, unvan: unvan, sira: yeniSira });

  ekipForm.reset();
  ekibiYonetGetir();
});

// ---- ÇALIŞANLAR: bölüm seçip isim seçme ----
let TUM_CALISANLAR = [];
const bolumSecim = document.getElementById("bolum-secim");
const atananSecim = document.getElementById("atanan-secim");

async function calisanlariYukle() {
  const { data, error } = await supabaseClient.from("calisanlar").select("*").order("ad_soyad");

  if (error) {
    console.error("Çalışanlar yüklenemedi:", error.message);
    bolumSecim.innerHTML = '<option value="">Hata: ' + error.message + '</option>';
    return;
  }

  if (!data || data.length === 0) {
    bolumSecim.innerHTML = '<option value="">Çalışan bulunamadı — SQL çalıştırıldı mı?</option>';
    return;
  }

  TUM_CALISANLAR = data;

  const bolumler = [...new Set(data.map((c) => c.bolum))];
  bolumSecim.innerHTML = '<option value="">Bölüm seç</option>';
  bolumler.forEach((b) => {
    const opt = document.createElement("option");
    opt.value = b;
    opt.textContent = b;
    bolumSecim.appendChild(opt);
  });
}

bolumSecim.addEventListener("change", () => {
  const secilenBolum = bolumSecim.value;
  atananSecim.innerHTML = '<option value="">İsim seç</option>';

  if (!secilenBolum) {
    atananSecim.innerHTML = '<option value="">Önce bölüm seç</option>';
    return;
  }

  TUM_CALISANLAR
    .filter((c) => c.bolum === secilenBolum)
    .forEach((c) => {
      const opt = document.createElement("option");
      opt.value = c.ad_soyad;
      opt.textContent = c.ad_soyad + (c.unvan ? " — " + c.unvan : "");
      atananSecim.appendChild(opt);
    });
});

// Giriş formu gönderilince
girisForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  hataMesaji.textContent = "";

  const email = document.getElementById("email").value;
  const sifre = document.getElementById("sifre").value;

  const { data, error } = await supabaseClient.auth.signInWithPassword({
    email: email,
    password: sifre,
  });

  if (error) {
    hataMesaji.textContent = "Giriş başarısız: " + error.message;
    return;
  }

  if (!(await adminMi(data.user))) {
    return;
  }

  panelGoster(data.user.email);
});

// Çıkış butonu
cikisBtn.addEventListener("click", async () => {
  await supabaseClient.auth.signOut();
  panelEkrani.style.display = "none";
  girisEkrani.style.display = "block";
  girisForm.reset();
});

oturumKontrol();
