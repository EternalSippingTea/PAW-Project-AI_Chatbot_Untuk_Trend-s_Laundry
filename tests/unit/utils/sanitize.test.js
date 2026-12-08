import { describe, it, expect } from 'vitest';
const { sanitizeText, stripHtml } = require('../../../utils/sanitize');

describe('sanitizeText', () => {
    it('menghapus spasi di depan/belakang dan merapatkan spasi ganda', () => {
        expect(sanitizeText('   Rizki    Ramadan   ')).toBe('Rizki Ramadan');
        expect(sanitizeText('\tJl. Melati   No. 5 \n')).toBe('Jl. Melati No. 5');
    });

    it('membuang karakter kontrol dan karakter tak terlihat', () => {
        expect(sanitizeText('Far\u0000han​')).toBe('Farhan');
        expect(sanitizeText('﻿Cuci\u0007 Kering')).toBe('Cuci Kering');
    });

    it('mempertahankan baris baru pada mode multiline, maksimal satu baris kosong', () => {
        expect(sanitizeText('  baris 1  \r\n\r\n\r\n\r\n   baris   2 ', { multiline: true }))
            .toBe('baris 1\n\nbaris 2');
    });

    it('tidak menghapus tag HTML kecuali diminta', () => {
        expect(sanitizeText('  <b>test</b>  ')).toBe('<b>test</b>');
    });

    it('menghapus tag HTML pada kolom teks bebas', () => {
        expect(sanitizeText('<b>test</b>', { stripTags: true })).toBe('test');
        expect(sanitizeText('<img src=x onerror=alert(1)>Jl. Mawar', { stripTags: true })).toBe('Jl. Mawar');
        expect(sanitizeText('<script>alert("XSS")</script>', { stripTags: true })).toBe('alert("XSS")');
    });

    it('tidak mengubah makna teks biasa yang memakai tanda < atau >', () => {
        expect(sanitizeText('suhu < 30 derajat & > 20', { stripTags: true })).toBe('suhu < 30 derajat & > 20');
        expect(sanitizeText('berat <5 kg', { stripTags: true })).toBe('berat <5 kg');
        expect(sanitizeText("Jl. O'Neil No. 3 - Blok A/B", { stripTags: true })).toBe("Jl. O'Neil No. 3 - Blok A/B");
    });

    it('mengembalikan nilai non-string apa adanya agar validator yang menolaknya', () => {
        expect(sanitizeText(123)).toBe(123);
        expect(sanitizeText(undefined)).toBeUndefined();
        expect(sanitizeText(['a'])).toEqual(['a']);
    });
});

describe('stripHtml', () => {
    it('membersihkan tag bertumpuk dan komentar HTML', () => {
        expect(stripHtml('<scr<b>ipt>alert(1)</scr</b>ipt>')).toBe('alert(1)');
        expect(stripHtml('a<!-- komentar -->b')).toBe('ab');
        expect(stripHtml('a<!-- tidak ditutup')).toBe('a');
    });
});
