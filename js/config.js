const CONFIG = {
  // Kata sandi halaman awal (tanggal + bulan ulang tahun)
  password: "0212",
  wrongPasswordMessage: "Kata sandi belum tepat. Gunakan 4 digit tanggal dan bulan lahirmu.",

  // Nomor WhatsApp tujuan (awali dengan kode negara 62 tanpa tanda + atau spasi)
  whatsappNumber: "6281234567890",

  // Lokasi file musik lokal di dalam folder aset
  musicPath: "aset/musik.mp3",

  // Konten Buku Kuno (Gunakan {nama} jika ingin menyisipkan nama yang diketik di awal)
  book: {
    coverTitle: "buku 2 Desember",
    coverSubtitle: "Untuk {nama}",
    pages: [
      {
        title: "Lembar Pertama",
        paragraphs: [
          "Selamat ulang tahun, {nama}. Tidak terasa waktu berjalan begitu cepat membawa kita sampai di titik hari ini.",
          "Di lembar pertama ini, aku hanya ingin memastikan kamu tahu bahwa kehadiranmu menjadi bagian penting dalam perjalanan hariku."
        ]
      },
      {
        title: "Lembar Kedua",
        paragraphs: [
          "Banyak sekali hal yang kita lakukan setahun ini yang tidak bisa aku sebutin satu satu.",
          "Semoga di usia yang baru ini, setiap langkah yang kamu pilih selalu dimudahkan dan dipertemukan dengan hal-hal baik."
        ]
      },
      {
        title: "Lembar Ketiga",
        paragraphs: [
          "Sebelum buku ini berakhir aku ingin aku dan kamu,tidak menjadi asing bagaimanapun yang terjadi.",
          "website ini aku buat dari tanggal 23 november semoga kamu suka walau aku masih belajar untuk membuat motian grafik ini maaf kalo jelek.",
          "Terima kasih sudah menemaniku selama ini semoga semakin bertambah usia kita berdua kita semakin akrab."
        ]
      }
    ]
  },

  // Teks yang muncul saat zoom out terakhir animasi grafik
  endingQuote:
    "Dari animasi ini kita belajar bahwa setiap pertemuan pasti ada perpisahan. Dan semoga saat kita berpisah nanti, perpisahan kita berakhir baik."
};
