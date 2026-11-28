import { describe, it, expect } from 'vitest';
import { pecahBarang, initials, escapeHtml, labelMetode, labelTempo } from '../../../lib/utils';

describe('unit · text: helpers', () => {
  it('splits an item description into separate goods', () => {
    expect(pecahBarang('Gula 1kg, Kopi ABC & Rokok')).toEqual(['Gula 1kg', 'Kopi ABC', 'Rokok']);
    expect(pecahBarang('Beras dan Minyak')).toEqual(['Beras', 'Minyak']);
    expect(pecahBarang('')).toEqual([]);
    expect(pecahBarang(null)).toEqual([]);
  });

  it('builds initials for avatars', () => {
    expect(initials('Budi Santoso')).toBe('BS');
    expect(initials('budi')).toBe('BU');
    expect(initials('')).toBe('?');
  });

  it('escapes HTML so printed reports cannot be broken by user input', () => {
    expect(escapeHtml('<b>"Tom" & \'Jerry\'</b>')).toBe('&lt;b&gt;&quot;Tom&quot; &amp; &#39;Jerry&#39;&lt;/b&gt;');
    expect(escapeHtml(null)).toBe('');
  });

  it('returns readable labels for payment methods and due-date options', () => {
    expect(labelMetode('qris')).toBe('QRIS');
    expect(labelMetode('transfer')).toBe('Transfer');
    expect(labelMetode(null)).toBe('Tunai');
    expect(labelTempo('gajian')).toBe('Tempo Akhir Bulan');
    expect(labelTempo(null)).toBe('Kasbon');
  });
});
