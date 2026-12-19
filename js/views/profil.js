/**
 * profil.js — Setting Data & Foto Profil (akun siswa & guru) — v1.5
 * Perubahan langsung tersimpan ke Data Siswa & Kartu Pelajar / Data Guru & Staf.
 * NIS, NISN, Nama (dan Kode Pegawai, kelas, status) dikunci: hanya Superadmin yang
 * dapat mengubahnya lewat Master Data.
 */
(function (global) {
  'use strict';

  var INPUT = 'w-full rounded-xl border-slate-300 dark:bg-dark-surface-2 dark:border-white/15 text-sm';
  function esc(x) { return UI.esc(x); }

  function terkunci(label, nilai) {
    return '<div class="flex flex-col gap-1"><span class="text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1">' + label +
      '<span class="material-symbols-outlined text-sm text-slate-400" title="Hanya Superadmin yang dapat mengubah">lock</span></span>' +
      '<div class="px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-dark-surface-3 text-sm font-semibold text-slate-700 dark:text-slate-200 select-all">' + esc(nilai || '-') + '</div></div>';
  }
  function isian(label, name, nilai, attr) {
    return '<label class="flex flex-col gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300">' + label +
      '<input name="' + name + '" value="' + esc(nilai || '') + '" ' + (attr || '') + ' class="' + INPUT + '"></label>';
  }

  async function render(main) {
    main.innerHTML = '<div class="sirfal-card p-8 text-sm text-slate-500 view-enter">Memuat data profil...</div>';
    var res = await API.call('profil.get', {});
    if (!res.success) { main.innerHTML = '<div class="sirfal-card p-8 text-sm text-slate-500">' + esc(res.message) + '</div>'; return; }
    var d = res.data, x = d.data, siswa = d.tipe === 'siswa';
    var fotoBaru = '';

    main.innerHTML =
      '<div class="grid grid-cols-1 lg:grid-cols-12 gap-5 view-enter">' +
        '<section class="lg:col-span-4 sirfal-card p-5 flex flex-col items-center gap-4 text-center">' +
          '<div class="relative">' +
            '<div id="pf-foto" class="w-40 h-52 rounded-3xl overflow-hidden bg-slate-100 dark:bg-dark-surface-3 flex items-center justify-center ring-4 ring-white dark:ring-dark-surface shadow-lg">' +
              (d.foto ? '<img src="' + d.foto + '" alt="Foto profil" class="w-full h-full object-cover">' : '<span class="material-symbols-outlined text-6xl text-slate-300">person</span>') +
            '</div>' +
            '<label class="absolute -bottom-3 left-1/2 -translate-x-1/2 btn-pill btn-primary text-xs cursor-pointer whitespace-nowrap shadow-md"><span class="material-symbols-outlined text-base">photo_camera</span>' + (d.adaFoto ? 'Ganti Foto' : 'Unggah Foto') +
              '<input id="pf-file" type="file" accept="image/*" class="hidden"></label>' +
          '</div>' +
          '<div class="pt-3"><p class="font-title font-bold text-lg">' + esc(x.NamaLengkap) + '</p>' +
            '<p class="text-xs text-slate-500">' + (siswa ? 'Kelas ' + esc(x.NamaKelas || '-') + ' • ' + esc(x.Status || '') : esc(x.Jabatan || 'Guru') + ' • ' + esc(x.Status || '')) + '</p></div>' +
          '<p class="text-[11px] text-slate-500 max-w-xs">Foto formal 3×4, wajah terlihat jelas. Foto ini dipakai di ' + (siswa ? '<b>Data Siswa</b> dan <b>Kartu Pelajar</b>.' : '<b>Data Guru & Staf</b> dan verifikasi wajah presensi.') + '</p>' +
          '<p id="pf-foto-info" class="text-xs font-semibold text-light-primary dark:text-dark-primary"></p>' +
          // v1.11: QR siswa (sama dengan QR kartu pelajar) untuk presensi
          (siswa && d.qr ? '<div class="w-full border-t border-slate-200/70 dark:border-white/10 pt-4 flex flex-col items-center gap-2">' +
            '<p class="font-title font-bold text-sm">Kode QR Saya</p>' +
            '<div id="pf-qr" class="w-48 h-48 rounded-2xl bg-white p-2 ring-1 ring-slate-200 flex items-center justify-center text-xs text-slate-400">Membuat QR...</div>' +
            '<p class="text-[11px] text-slate-500 max-w-xs">Tunjukkan QR ini ke Guru Piket untuk presensi. Sama dengan QR di Kartu Pelajar.</p>' +
            '<button type="button" id="pf-qr-unduh" class="btn-pill btn-mint text-xs" disabled><span class="material-symbols-outlined text-base">download</span>Unduh QR</button>' +
          '</div>' : '') +
        '</section>' +
        '<section class="lg:col-span-8 sirfal-card p-5 flex flex-col gap-5">' +
          '<div><h2 class="font-title font-bold text-lg">Setting Data</h2><p class="text-xs text-slate-500">Data yang bergembok hanya dapat diubah oleh Superadmin. Hubungi admin madrasah bila ada kesalahan.</p></div>' +
          '<div class="grid grid-cols-1 sm:grid-cols-3 gap-3">' +
            (siswa ? terkunci('NIS', x.NIS) + terkunci('NISN', x.NISN) + terkunci('Nama Lengkap', x.NamaLengkap)
                   : terkunci('Kode Pegawai', x.GuruID) + terkunci('Nama Lengkap', x.NamaLengkap) + terkunci('Mapel Diampu', x.MapelAmpu)) +
          '</div>' +
          '<form id="pf-form" class="grid grid-cols-1 sm:grid-cols-2 gap-3">' +
            '<div class="sm:col-span-2 flex flex-col gap-1"><span class="text-xs font-semibold text-slate-600 dark:text-slate-300">Tempat, Tanggal Lahir</span>' +
              '<div class="grid grid-cols-[1fr_auto_1fr] items-center gap-2"><input name="TempatLahir" value="' + esc(x.TempatLahir || '') + '" placeholder="Tempat lahir" class="' + INPUT + '"><span class="text-slate-400">,</span>' +
              '<input name="TanggalLahir" type="date" value="' + esc(x.TanggalLahir || '') + '" class="' + INPUT + '"></div></div>' +
            (siswa
              ? '<label class="flex flex-col gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300">Jenis Kelamin<select name="JenisKelamin" class="' + INPUT + '"><option value="L">Laki-laki</option><option value="P" ' + (x.JenisKelamin === 'P' ? 'selected' : '') + '>Perempuan</option></select></label>' +
                isian('Nama Orang Tua / Wali', 'NamaWali', x.NamaWali) +
                isian('No. WhatsApp Wali', 'NoWAWali', x.NoWAWali, 'inputmode="tel" placeholder="08xxxxxxxxxx"') +
                isian('Email Wali', 'EmailWali', x.EmailWali, 'type="email"') +
                '<label class="sm:col-span-2 flex flex-col gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300">Alamat<textarea name="Alamat" rows="2" maxlength="250" class="' + INPUT + '">' + esc(x.Alamat || '') + '</textarea></label>'
              : isian('NUPTK', 'NUPTK', x.NUPTK, 'inputmode="numeric"') +
                isian('No. WhatsApp', 'NoWA', x.NoWA, 'inputmode="tel" placeholder="08xxxxxxxxxx"') +
                isian('Email', 'Email', x.Email, 'type="email"') +
                // v1.13.3: rekening bank untuk transfer honorarium (sinkron dengan Data Guru & Staf)
                '<div class="sm:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 rounded-2xl border border-slate-200 dark:border-white/10">' +
                  '<p class="sm:col-span-3 text-xs font-bold text-slate-700 dark:text-slate-200">Rekening Bank untuk Transfer Honorarium</p>' +
                  isian('Bank', 'Bank', x.Bank, 'list="pf-bank" placeholder="mis. BSI"') +
                  isian('Nomor Rekening', 'NoRekening', x.NoRekening, 'inputmode="numeric" placeholder="hanya angka"') +
                  isian('Nama Pemilik Rekening', 'NamaRekening', x.NamaRekening, 'placeholder="sesuai buku tabungan"') +
                  '<datalist id="pf-bank">' + ['BSI (Bank Syariah Indonesia)', 'BRI', 'BNI', 'Bank Mandiri', 'BCA', 'BTN', 'Bank Muamalat', 'Bank BJB', 'BJB Syariah', 'CIMB Niaga', 'Bank Danamon', 'BPR / BPRS'].map(function (b) { return '<option value="' + b + '">'; }).join('') + '</datalist>' +
                  '<p class="sm:col-span-3 text-[11px] text-slate-500">Otomatis tersinkron ke Data Guru & Staf dan dipakai bendahara saat mentransfer honorarium.</p>' +
                '</div>') +
            '<div class="sm:col-span-2 flex justify-end"><button type="submit" class="btn-pill btn-primary text-xs"><span class="material-symbols-outlined text-base">save</span>Simpan Data</button></div>' +
          '</form>' +
        '</section>' +
      '</div>';

    if (siswa && d.qr) {
      (global.MuatLib ? global.MuatLib.qr() : Promise.resolve()).then(function () {
        if (!global.QRCode || !global.QRCode.toDataURL) throw new Error('lib');
        return global.QRCode.toDataURL(d.qr, { width: 360, margin: 1, errorCorrectionLevel: 'M' });
      }).then(function (url) {
        var box = document.getElementById('pf-qr'); if (!box) return;
        box.innerHTML = '<img src="' + url + '" alt="QR ' + esc(x.NamaLengkap) + '" class="w-full h-full">';
        var b = document.getElementById('pf-qr-unduh');
        b.disabled = false;
        b.onclick = function () { var a = document.createElement('a'); a.href = url; a.download = 'QR-' + String(x.NIS || x.SiswaID) + '-' + String(x.NamaLengkap || '').replace(/[^A-Za-z0-9]+/g, '-') + '.png'; document.body.appendChild(a); a.click(); a.remove(); };
      }).catch(function () {
        var box = document.getElementById('pf-qr'); if (box) box.innerHTML = '<span class="text-danger px-3">QR belum dapat dibuat. Periksa koneksi internet lalu buka ulang halaman ini.</span>';
      });
    }

    document.getElementById('pf-file').onchange = async function (e) {
      var file = e.target.files[0];
      if (!file) return;
      try {
        fotoBaru = await UI.readFileAsDataUrl(file, { maxSide: 900 });
        document.getElementById('pf-foto').innerHTML = '<img src="' + fotoBaru + '" alt="Pratinjau foto" class="w-full h-full object-cover">';
        document.getElementById('pf-foto-info').textContent = 'Foto baru siap — klik "Simpan Data" untuk menyimpan.';
      } catch (err) { UI.toast(err.message, 'error'); }
    };
    var f = document.getElementById('pf-form');
    f.onsubmit = function (e) {
      e.preventDefault();
      var data = {};
      new FormData(f).forEach(function (v, k) { data[k] = v; });
      UI.withBusy(f.querySelector('[type=submit]'), async function () {
        var r = await API.call('profil.save', { data: data, fotoBase64: fotoBaru || undefined });
        UI.toast(r.message, r.success ? 'success' : 'error');
        if (r.success) {
          fotoBaru = '';
          document.getElementById('pf-foto-info').textContent = '';
          if (r.data && r.data.berubah && r.data.berubah.indexOf('FotoDriveID') > -1 && global.App && App.refreshUserFoto) App.refreshUserFoto();
        }
      });
    };
  }

  global.ProfilView = { render: render };
})(window);
