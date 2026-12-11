
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";

import {
    getAuth, createUserWithEmailAndPassword,
    signInWithEmailAndPassword, signOut, onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

import {
    getDatabase, ref, get, set, update, onValue
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js";

const firebaseConfig = {
    apiKey: "AIzaSyBiM4ZBA2CfAuOvTjlLT2yLMEs3iEgltoI",
    authDomain: "rasit-cocuk-takip.firebaseapp.com",
    databaseURL: "https://rasit-cocuk-takip-default-rtdb.europe-west1.firebasedatabase.app/",
    projectId: "rasit-cocuk-takip",
    storageBucket: "rasit-cocuk-takip.firebasestorage.app",
    messagingSenderId: "16390047023",
    appId: "1:16390047023:web:96c6a5446e45a0c7144dda"
};

const uygulama = initializeApp(firebaseConfig);
const auth = getAuth(uygulama);
const db = getDatabase(uygulama);

const eposta = document.getElementById("eposta");
const sifre = document.getElementById("sifre");
const rol = document.getElementById("rol");

const hesapDurumu = document.getElementById("hesapDurumu");
const eslestirmeKodu = document.getElementById("eslestirmeKodu");
const eslesmeDurumu = document.getElementById("eslesmeDurumu");
const konumDurumu = document.getElementById("konumDurumu");
const paylasimBilgisi = document.getElementById("paylasimBilgisi");
const haritaDurumu = document.getElementById("haritaDurumu");

const kayitBtn = document.getElementById("kayitBtn");
const girisBtn = document.getElementById("girisBtn");
const cikisBtn = document.getElementById("cikisBtn");
const kodOlusturBtn = document.getElementById("kodOlusturBtn");
const eslesBtn = document.getElementById("eslesBtn");
const ebeveynKodu = document.getElementById("ebeveynKodu");
const konumBaslatBtn = document.getElementById("konumBaslatBtn");
const konumDurdurBtn = document.getElementById("konumDurdurBtn");

let aktifKullanici = null;
let aktifRol = null;
let cocukDinleyicisi = null;
let konumTakipId = null;

let harita = null;
let konumIsaretcisi = null;
let dogrulukDairesi = null;
let ilkKonum = true;

function mesaj(element, yazi) {
    if (element) element.textContent = yazi;
}

// HARİTA
function haritayiHazirla() {
    if (harita || !window.L || !document.getElementById("harita")) return;

    harita = L.map("harita").setView([39, 35], 6);

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap katkıcıları",
        maxZoom: 19
    }).addTo(harita);
}

function haritadaKonumGoster(location) {
    if (!location || !Number.isFinite(Number(location.lat)) ||
        !Number.isFinite(Number(location.lon))) return;

    haritayiHazirla();
    if (!harita) {
        mesaj(haritaDurumu, "Harita yüklenemedi. İnternet bağlantısını kontrol edin.");
        return;
    }

    const nokta = [Number(location.lat), Number(location.lon)];

    if (!konumIsaretcisi) {
        konumIsaretcisi = L.marker(nokta).addTo(harita);
    } else {
        konumIsaretcisi.setLatLng(nokta);
    }

    konumIsaretcisi.bindPopup("Çocuğun güncel konumu");

    const dogruluk = Number(location.accuracy) || 0;

    if (dogruluk > 0) {
        if (!dogrulukDairesi) {
            dogrulukDairesi = L.circle(nokta, {
                radius: dogruluk,
                color: "#1976d2",
                fillOpacity: 0.12
            }).addTo(harita);
        } else {
            dogrulukDairesi.setLatLng(nokta);
            dogrulukDairesi.setRadius(dogruluk);
        }
    }

    if (ilkKonum) {
        harita.setView(nokta, 16);
        ilkKonum = false;
    } else {
        harita.panTo(nokta);
    }

    const saat = location.updatedAt
        ? new Date(location.updatedAt).toLocaleString("tr-TR")
        : "Bilinmiyor";

    mesaj(haritaDurumu, "Son güncelleme: " + saat +
        (dogruluk ? " | Yaklaşık doğruluk: " + Math.round(dogruluk) + " m" : ""));
}

haritayiHazirla();

// HESAP OLUŞTURMA
kayitBtn?.addEventListener("click", async () => {
    try {
        if (!eposta.value.trim() || !sifre.value) {
            mesaj(hesapDurumu, "E-posta ve şifre girin.");
            return;
        }

        const sonuc = await createUserWithEmailAndPassword(
            auth, eposta.value.trim(), sifre.value
        );

        await set(ref(db, "users/" + sonuc.user.uid), {
            uid: sonuc.user.uid,
            email: sonuc.user.email,
            role: rol.value,
            createdAt: Date.now()
        });

        mesaj(hesapDurumu, "Hesap oluşturuldu.");
    } catch (hata) {
        mesaj(hesapDurumu, "Kayıt hatası: " + hata.message);
    }
});

// GİRİŞ
girisBtn?.addEventListener("click", async () => {
    try {
        await signInWithEmailAndPassword(auth, eposta.value.trim(), sifre.value);
        mesaj(hesapDurumu, "Giriş başarılı.");
    } catch (hata) {
        mesaj(hesapDurumu, "Giriş hatası: " + hata.message);
    }
});

// KONUM TAKİBİNİ DURDUR
function konumTakibiniDurdur() {
    if (konumTakipId !== null) {
        navigator.geolocation.clearWatch(konumTakipId);
        konumTakipId = null;
    }
}

// ÇIKIŞ
cikisBtn?.addEventListener("click", async () => {
    konumTakibiniDurdur();

    try {
        if (cocukDinleyicisi) {
            cocukDinleyicisi();
            cocukDinleyicisi = null;
        }

        await signOut(auth);
        mesaj(hesapDurumu, "Çıkış yapıldı.");
        mesaj(eslesmeDurumu, "");
        mesaj(eslestirmeKodu, "");
        mesaj(paylasimBilgisi, "Konum paylaşımı kapalı.");
    } catch (hata) {
        mesaj(hesapDurumu, hata.message);
    }
});

// PROFİL YÜKLEME
async function profilYukle(kullanici) {
    const kullaniciRef = ref(db, "users/" + kullanici.uid);
    let sonuc = await get(kullaniciRef);

    if (!sonuc.exists()) {
        await set(kullaniciRef, {
            uid: kullanici.uid,
            email: kullanici.email,
            role: rol.value,
            createdAt: Date.now()
        });
        sonuc = await get(kullaniciRef);
    }

    const profil = sonuc.val();
    aktifRol = profil.role || null;

    mesaj(hesapDurumu, "Giriş yapıldı. Rol: " + (aktifRol || "Belirlenmemiş"));

    mesaj(konumDurumu, aktifRol === "cocuk"
        ? "Konum paylaşımı henüz başlatılmadı."
        : "Çocuğun konumu bekleniyor.");

    if (eslestirmeKodu && aktifRol === "ebeveyn") {
        eslestirmeKodu.textContent = kullanici.uid;
    }
}

// EBEVEYN KODU
kodOlusturBtn?.addEventListener("click", () => {
    if (!aktifKullanici || aktifRol !== "ebeveyn") {
        mesaj(eslesmeDurumu, "Bu işlem ebeveyn hesabına özeldir.");
        return;
    }

    eslestirmeKodu.textContent = aktifKullanici.uid;
    mesaj(eslesmeDurumu, "Bu UID numarasını çocuğunuzla paylaşın.");
});

// EŞLEŞTİRME VE CANLI KONUM DİNLEME
eslesBtn?.addEventListener("click", async () => {
    try {
        if (!aktifKullanici) {
            mesaj(eslesmeDurumu, "Önce giriş yapın.");
            return;
        }

        const girilenUid = ebeveynKodu?.value.trim();

        if (!girilenUid) {
            mesaj(eslesmeDurumu, "UID numarasını girin.");
            return;
        }

        if (girilenUid === aktifKullanici.uid) {
            mesaj(eslesmeDurumu, "Kendi UID numaranızı kullanamazsınız.");
            return;
        }

        if (aktifRol === "cocuk") {
            await update(ref(db, "users/" + aktifKullanici.uid), {
                parentUid: girilenUid,
                linkedAt: Date.now()
            });

            mesaj(eslesmeDurumu, "Ebeveynle eşleşme tamamlandı.");
        } else if (aktifRol === "ebeveyn") {
            const cocukRef = ref(db, "users/" + girilenUid);

            if (cocukDinleyicisi) cocukDinleyicisi();

            cocukDinleyicisi = onValue(cocukRef, snapshot => {
                if (!snapshot.exists()) {
                    mesaj(eslesmeDurumu, "Çocuk hesabı bulunamadı.");
                    return;
                }

                const cocuk = snapshot.val();

                if (cocuk.parentUid !== aktifKullanici.uid) {
                    mesaj(eslesmeDurumu, "Bu çocuk hesabı sizinle eşleşmemiş.");
                    return;
                }

                mesaj(eslesmeDurumu, "Çocuk hesabı eşleşti: " +
                    (cocuk.email || cocuk.uid));

                if (cocuk.location) {
                    mesaj(konumDurumu, "Çocuğun konumu: " +
                        cocuk.location.lat + ", " + cocuk.location.lon);

                    haritadaKonumGoster(cocuk.location);
                } else {
                    mesaj(konumDurumu, "Çocuk henüz konum göndermedi.");
                    mesaj(haritaDurumu, "Çocuk konumu bekleniyor...");
                }
            }, hata => {
                mesaj(eslesmeDurumu, "Okuma hatası: " + hata.message);
            });
        } else {
            mesaj(eslesmeDurumu, "Hesap rolü belirlenmemiş.");
        }
    } catch (hata) {
        mesaj(eslesmeDurumu, "Eşleştirme hatası: " + hata.message);
    }
});

// ÇOCUK KONUM PAYLAŞIMINI BAŞLAT
konumBaslatBtn?.addEventListener("click", async () => {
    if (!aktifKullanici || aktifRol !== "cocuk") {
        mesaj(paylasimBilgisi, "Bu işlem çocuk hesabına özeldir.");
        return;
    }

    if (!navigator.geolocation) {
        mesaj(paylasimBilgisi, "Bu cihaz konum özelliğini desteklemiyor.");
        return;
    }

    try {
        const profilSonuc = await get(ref(db, "users/" + aktifKullanici.uid));
        const profil = profilSonuc.val();

        if (!profil || !profil.parentUid) {
            mesaj(paylasimBilgisi, "Önce ebeveyn hesabıyla eşleşin.");
            return;
        }

        if (konumTakipId !== null) {
            mesaj(paylasimBilgisi, "Konum paylaşımı zaten açık.");
            return;
        }

        mesaj(paylasimBilgisi, "Konum izni bekleniyor...");

        konumTakipId = navigator.geolocation.watchPosition(
            async konum => {
                try {
                    const location = {
                        lat: konum.coords.latitude,
                        lon: konum.coords.longitude,
                        accuracy: konum.coords.accuracy,
                        updatedAt: Date.now()
                    };

                    await update(ref(db, "users/" + aktifKullanici.uid), { location });

                    mesaj(konumDurumu, "Konum gönderildi: " +
                        location.lat.toFixed(5) + ", " + location.lon.toFixed(5));

                    mesaj(paylasimBilgisi, "Konum paylaşımı açık. Son güncelleme: " +
                        new Date(location.updatedAt).toLocaleTimeString("tr-TR"));
                } catch (hata) {
                    mesaj(paylasimBilgisi, "Konum gönderme hatası: " + hata.message);
                }
            },
            hata => {
                konumTakibiniDurdur();

                const aciklama = {
                    1: "Konum izni verilmedi.",
                    2: "Konum bilgisi alınamadı.",
                    3: "Konum isteği zaman aşımına uğradı."
                };

                mesaj(paylasimBilgisi, aciklama[hata.code] || hata.message);
            },
            {
                enableHighAccuracy: true,
                maximumAge: 5000,
                timeout: 20000
            }
        );
    } catch (hata) {
        mesaj(paylasimBilgisi, "Başlatma hatası: " + hata.message);
    }
});

// KONUM PAYLAŞIMINI DURDUR
konumDurdurBtn?.addEventListener("click", () => {
    konumTakibiniDurdur();
    mesaj(paylasimBilgisi, "Konum paylaşımı durduruldu.");
});

// OTURUM KONTROLÜ
onAuthStateChanged(auth, async kullanici => {
    konumTakibiniDurdur();
    aktifKullanici = kullanici;

    if (cocukDinleyicisi) {
        cocukDinleyicisi();
        cocukDinleyicisi = null;
    }

    if (kullanici) {
        try {
            await profilYukle(kullanici);
            mesaj(paylasimBilgisi, "Konum paylaşımı kapalı.");
        } catch (hata) {
            mesaj(hesapDurumu, "Profil hatası: " + hata.message);
        }
    } else {
        aktifRol = null;
        mesaj(hesapDurumu, "Giriş yapılmadı.");
        mesaj(konumDurumu, "Konum bekleniyor.");
        mesaj(paylasimBilgisi, "Konum paylaşımı kapalı.");
        mesaj(haritaDurumu, "Çocuk konumu bekleniyor...");
    }
});

console.log("Raşit Çocuk Takip canlı harita sistemi hazır.");
