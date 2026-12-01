document.addEventListener("DOMContentLoaded", () => {
  const loginScreen = document.getElementById("login-screen");
  const bookScreen = document.getElementById("book-screen");
  const graphScreen = document.getElementById("graph-screen");

  const loginForm = document.getElementById("login-form");
  const nameInput = document.getElementById("visitor-name");
  const passwordInput = document.getElementById("visitor-password");
  const loginError = document.getElementById("login-error");

  const bgMusic = document.getElementById("bg-music");
  bgMusic.src = CONFIG.musicPath;

  const endingOverlay = document.getElementById("ending-overlay");
  const endingMessageEl = document.getElementById("ending-message");
  const waForm = document.getElementById("wa-form");
  const finalNoteInput = document.getElementById("final-note");
  const waError = document.getElementById("wa-error");

  endingMessageEl.textContent = CONFIG.endingQuote;

  let visitorName = "";

  // Inisialisasi mesin grafik
  const graphApp = new HyperbolicGraphAnimation("math-canvas", () => {
    endingOverlay.classList.add("visible");
  });

  // Inisialisasi kontroler buku kuno
  const bookApp = new AncientBookController(() => {
    // Buku sudah menghilang -> pindah ke layar grafik & mulai musik MP3
    bookScreen.classList.remove("active");
    graphScreen.classList.add("active");

    bgMusic.play().catch(() => {
      const resumeAudio = () => {
        bgMusic.play().catch(() => {});
        document.removeEventListener("pointerdown", resumeAudio);
      };
      document.addEventListener("pointerdown", resumeAudio);
    });

    graphApp.start();
  });

  // 1. Proses Login
  loginForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const enteredName = nameInput.value.trim();
    const enteredPass = passwordInput.value.trim();

    if (!enteredName) {
      loginError.textContent = "Silakan isi namamu terlebih dahulu.";
      return;
    }

    if (enteredPass !== CONFIG.password) {
      loginError.textContent = CONFIG.wrongPasswordMessage;
      passwordInput.value = "";
      passwordInput.focus();
      return;
    }

    loginError.textContent = "";
    visitorName = enteredName;
    bookApp.populateContent(visitorName);

    // Biarkan layar login memudar keluar dulu sampai layar gelap,
    // baru buku kuno muncul perlahan dari bayangan
    loginScreen.classList.remove("active");
    bookScreen.classList.add("active");

    setTimeout(() => {
      bookApp.showSlowly();
    }, 1150);
  });

  // 2. Proses Kirim Pesan Terakhir ke WhatsApp (Form tetap ada)
  waForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const messageText = finalNoteInput.value.trim();

    if (!messageText) {
      waError.textContent = "Pesan terakhir tidak boleh kosong sebelum dikirim.";
      finalNoteInput.focus();
      return;
    }

    waError.textContent = "";
    const formattedMessage = `Pesan dari ${visitorName}:\n\n${messageText}`;
    const cleanPhone = CONFIG.whatsappNumber.replace(/[^0-9]/g, "");
    const waUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(formattedMessage)}`;

    window.open(waUrl, "_blank", "noopener,noreferrer");
  });
});
