
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";

import {
    getAuth,
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    signOut,
    onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

import {
    getDatabase,
    ref,
    get,
    set,
    update,
    onValue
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

const kayitBtn = document.getElementById("kayitBtn");
const girisBtn = document.getElementById("girisBtn");
const cikisBtn = document.getElementById("cikisBtn");
const kodOlusturBtn = document.getElementById("kodOlusturBtn");
const eslesBtn = document.getElementById("eslesBtn");
const ebeveynKodu = document.getElementById("ebeveynKodu");

let aktifKullanici = null;
let aktifRol = null;
let cocukDinleyicisi = null;

function mesaj(element, yazi) {
    if (element) element.textContent = yazi;
}

// Kullanıcı kaydı
kayitBtn?.addEventListener("click", async () => {
    try {
        if (!eposta.value.trim() || !sifre.value) {
            mesaj(hesapDurumu, "E-posta ve şifre girin.");
            return;
        }

        const sonuc = await createUserWithEmailAndPassword(
            auth,
            eposta.value.trim(),
            sifre.value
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

// Giriş
girisBtn?.addEventListener("click", async () => {
    try {
        await signInWithEmailAndPassword(
            auth,
            eposta.value.trim(),
            sifre.value
        );

        mesaj(hesapDurumu, "Giriş başarılı.");
    } catch (hata) {
        mesaj(hesapDurumu, "Giriş hatası: " + hata.message);
    }
});

// Çıkış
cikisBtn?.addEventListener("click", async () => {
    try {
        await signOut(auth);
        mesaj(hesapDurumu, "Çıkış yapıldı.");
        mesaj(eslesmeDurumu, "");
        mesaj(eslestirmeKodu, "");
    } catch (hata) {
        mesaj(hesapDurumu, hata.message);
    }
});

// Kullanıcı bilgilerini yükle
async function profilYukle(kullanici) {
    const kullaniciRef = ref(db, "users/" + kullanici.uid);
    const sonuc = await get(kullaniciRef);

    if (!sonuc.exists()) {
        await set(kullaniciRef, {
            uid: kullanici.uid,
            email: kullanici.email,
            role: rol.value,
            createdAt: Date.now()
        });
    }

    const profil = (await get(kullaniciRef)).val();

    aktifRol = profil.role || null;

    mesaj(
        hesapDurumu,
        "Giriş yapıldı. Rol: " + (aktifRol || "Belirlenmemiş")
    );

    mesaj(konumDurumu, "Konum paylaşımı henüz başlatılmadı.");

    if (eslestirmeKodu) {
        eslestirmeKodu.textContent =
            aktifRol === "ebeveyn" ? kullanici.uid : "";
    }
}

// Ebeveyn UID numarasını göster
kodOlusturBtn?.addEventListener("click", () => {
    if (!aktifKullanici || aktifRol !== "ebeveyn") {
        mesaj(eslesmeDurumu, "Bu işlem ebeveyn hesabına özeldir.");
        return;
    }

    if (eslestirmeKodu) {
        eslestirmeKodu.textContent = aktifKullanici.uid;
    }

    mesaj(eslesmeDurumu, "Bu UID numarasını çocuğunuzla paylaşın.");
});

// Eşleştirme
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
            
            await update(
                ref(db, "users/" + aktifKullanici.uid),
                {
                    parentUid: girilenUid,
                    linkedAt: Date.now()
                }
            );

            mesaj(eslesmeDurumu, "Ebeveynle eşleşme tamamlandı.");
        } else if (aktifRol === "ebeveyn") {
            const cocukRef = ref(db, "users/" + girilenUid);

            if (cocukDinleyicisi) {
                cocukDinleyicisi();
                cocukDinleyicisi = null;
            }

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

                mesaj(
                    eslesmeDurumu,
                    "Çocuk hesabı eşleşti: " + (cocuk.email || cocuk.uid)
                );

                if (cocuk.location) {
                    mesaj(
                        konumDurumu,
                        "Çocuğun konumu: " +
                        cocuk.location.lat + ", " +
                        cocuk.location.lon
                    );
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

// Oturum kontrolü
onAuthStateChanged(auth, async kullanici => {
    aktifKullanici = kullanici;

    if (cocukDinleyicisi) {
        cocukDinleyicisi();
        cocukDinleyicisi = null;
    }

    if (kullanici) {
        try {
            await profilYukle(kullanici);
        } catch (hata) {
            mesaj(hesapDurumu, "Profil hatası: " + hata.message);
        }
    } else {
        aktifRol = null;
        mesaj(hesapDurumu, "Giriş yapılmadı.");
        mesaj(konumDurumu, "Konum bekleniyor.");
    }
});

console.log("Raşit Çocuk Takip hazır.");
