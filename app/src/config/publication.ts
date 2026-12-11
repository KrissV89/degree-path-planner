import alejandroPhoto from '../assets/alejandro.webp';
import enmanuelPhoto from '../assets/enmanuel.webp';
import donationQr from '../assets/donacion-20000.png';
import type { ProgramPlan } from '../domain/types';

export const HIDE_AUTHOR_PHOTOS = import.meta.env.VITE_HIDE_AUTHOR_PHOTOS === 'true';

export const AUTHORS = [
  {
    name: 'Alejandro Villate Acevedo',
    initials: 'AV',
    program: 'Ingeniería Eléctrica y Electrónica',
    semester: '6.º semestre',
    photo: HIDE_AUTHOR_PHOTOS ? null : alejandroPhoto,
  },
  {
    name: 'Enmanuel David Diaz Molinares',
    initials: 'ED',
    program: 'Ciencia de Datos',
    semester: '6.º semestre',
    photo: HIDE_AUTHOR_PHOTOS ? null : enmanuelPhoto,
  },
] as const;

export const DONATION_CONFIG = {
  amountCop: 20000,
  brebKey: '@enmanuel742',
  contactEmail: 'enma.university@gmail.com',
  qrUrl: donationQr,
} as const;

export function displayPlanName(_id: string, p: ProgramPlan): string {
  return p.name
    .replace(' · BER1', ' (si empezaste con English I)')
    .replace(' · BER2', ' (si empezaste con Business English I)')
    .replace(
      'Doble Programa: Ingeniería Eléctrica - Electrónica',
      'Eléctrica + Electrónica (doble programa)',
    );
}

export function formatCop(n: number): string {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(n);
}

export function formatNum(n: number): string {
  return n.toLocaleString('es-CO');
}

export function normalizeText(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}
