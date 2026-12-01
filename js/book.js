class AncientBookController {
  constructor(onBookFinished) {
    this.onBookFinished = onBookFinished;
    this.wrapper = document.getElementById("book-wrapper");
    this.bookEl = document.getElementById("ancient-book");
    this.coverEl = document.getElementById("book-cover");
    this.sheets = [
      document.querySelector('.book-sheet[data-sheet="1"]'),
      document.querySelector('.book-sheet[data-sheet="2"]'),
      document.querySelector('.book-sheet[data-sheet="3"]')
    ];

    // Step:
    // 0 = buku tertutup
    // 1 = sampul terbuka (lembar 1 terlihat)
    // 2 = lembar 1 terbalik (lembar 2 terlihat)
    // 3 = lembar 2 terbalik (lembar 3 terlihat)
    // 4 = buku ditutup & menghilang
    this.step = 0;
    this.isAnimating = false;
    this.isReady = false;

    this.bindEvents();
  }

  populateContent(visitorName) {
    const formatText = (str) => str.replace(/\{nama\}/gi, visitorName);

    document.getElementById("book-cover-title").textContent = formatText(CONFIG.book.coverTitle);
    document.getElementById("book-cover-recipient").textContent = formatText(CONFIG.book.coverSubtitle);

    CONFIG.book.pages.forEach((page, index) => {
      const pageNum = index + 1;
      const titleEl = document.getElementById(`page-${pageNum}-title`);
      const bodyEl = document.getElementById(`page-${pageNum}-body`);

      if (titleEl) titleEl.textContent = formatText(page.title);
      if (bodyEl) {
        bodyEl.innerHTML = "";
        page.paragraphs.forEach((paragraph) => {
          const p = document.createElement("p");
          p.textContent = formatText(paragraph);
          bodyEl.appendChild(p);
        });
      }
    });
  }

  showSlowly() {
    requestAnimationFrame(() => {
      this.wrapper.classList.add("appear");
      setTimeout(() => {
        this.isReady = true;
      }, 1500);
    });
  }

  bindEvents() {
    const handleAdvance = () => {
      if (!this.isReady || this.isAnimating) return;
      this.nextStep();
    };

    this.bookEl.addEventListener("click", handleAdvance);
    this.bookEl.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        handleAdvance();
      }
    });
  }

  nextStep() {
    this.isAnimating = true;

    if (this.step === 0) {
      // Buka sampul depan -> Lembar 1
      this.bookEl.classList.add("is-open");
      this.coverEl.classList.add("flipped");
      this.step = 1;
      setTimeout(() => { this.isAnimating = false; }, 1100);

    } else if (this.step === 1) {
      // Balik Lembar 1 -> Lembar 2
      this.sheets[0].classList.add("flipped");
      this.step = 2;
      setTimeout(() => { this.isAnimating = false; }, 1050);

    } else if (this.step === 2) {
      // Balik Lembar 2 -> Lembar 3
      this.sheets[1].classList.add("flipped");
      this.step = 3;
      setTimeout(() => { this.isAnimating = false; }, 1050);

    } else if (this.step === 3) {
      // Tutup kembali semua halaman dan sampul
      this.step = 4;
      this.sheets[1].classList.remove("flipped");
      this.sheets[0].classList.remove("flipped");
      this.coverEl.classList.remove("flipped");
      this.bookEl.classList.remove("is-open");

      // Setelah buku tertutup rapi, hilangkan perlahan lalu mulai grafik
      setTimeout(() => {
        this.wrapper.classList.remove("appear");
        this.wrapper.classList.add("vanish");

        setTimeout(() => {
          if (typeof this.onBookFinished === "function") {
            this.onBookFinished();
          }
        }, 2100);
      }, 1250);
    }
  }
}
