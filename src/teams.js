// Os 12 times inscritos. O escudo é achado por uma palavra do nome, então "Frassati" já basta.
import c0 from './assets/escudos/beata-chiara-luce.webp';
import c1 from './assets/escudos/sao-francisco-de-assis.webp';
import c2 from './assets/escudos/santa-teresinha.webp';
import c3 from './assets/escudos/sao-pier-giorgio-frassati.webp';
import c4 from './assets/escudos/sao-gaspar-bertoni.webp';
import c5 from './assets/escudos/sao-tarcisio.webp';
import c6 from './assets/escudos/santa-jacinta-marto.webp';
import c7 from './assets/escudos/sao-joao-paulo-ii.webp';
import c8 from './assets/escudos/santa-joana-darc.webp';
import c9 from './assets/escudos/beata-sandra-sabattini.webp';
import c10 from './assets/escudos/sao-domingos-savio.webp';
import c11 from './assets/escudos/sao-luis-gonzaga.webp';

export const TEAMS = [
  { name: 'Beata Chiara Luce', key: 'chiara', color: '#6a1fb0', crest: c0 },
  { name: 'São Francisco de Assis', key: 'francisco', color: '#c8102e', crest: c1 },
  { name: 'Santa Teresinha', key: 'teresinha', color: '#e0217f', crest: c2 },
  { name: 'São Pier Giorgio Frassati', key: 'frassati', color: '#0f43c4', crest: c3 },
  { name: 'São Gaspar Bertoni', key: 'gaspar', color: '#4aa9e8', crest: c4 },
  { name: 'São Tarcísio', key: 'tarcisio', color: '#f25c05', crest: c5 },
  { name: 'Santa Jacinta Marto', key: 'jacinta', color: '#a52bc4', crest: c6 },
  { name: 'São João Paulo II', key: 'joao paulo', color: '#7d0a22', crest: c7 },
  { name: 'Santa Joana d’Arc', key: 'joana', color: '#006b34', crest: c8 },
  { name: 'Beata Sandra Sabattini', key: 'sabattini', color: '#2b2c33', crest: c9 },
  { name: 'São Domingos Sávio', key: 'savio', color: '#0c2a80', crest: c10 },
  { name: 'São Luís Gonzaga', key: 'gonzaga', color: '#00b83a', crest: c11 },
];
const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const official = (name) => TEAMS.find((t) => plain(name).includes(t.key));
