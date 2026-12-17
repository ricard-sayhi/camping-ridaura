// Latest items from each partner's official site, read 2026-12-17 (titles as published, original language).
// lang: language the titles are published in (ca, es, en), checked title by title; null when titles are only proper names.
// An item may override it with its own `lang`. The card shows a small tag when it differs from the page language.
// kind: 'news' (articles) or 'agenda' (dated events, for sites without a news section).
// To refresh: re-read each `section` URL and replace the three items. A scheduled job can do this (see docs/strategy.md).
export const UPDATED = '2026-12-17';
export const FEED = {
  costabrava: { src: 'costabrava.org', lang: 'ca', url: 'https://costabrava.org/', section: 'https://costabrava.org/blog/', kind: 'news', items: [
    { t: 'Petits festivals musicals: L’alternativa', d: '2026-12-16', u: 'https://costabrava.org/blog/petits-festivals-musicals-lalternativa/' },
    { t: 'Guia de restaurants amb Estrella Michelin a les comarques gironines', d: '2026-12-15', u: 'https://costabrava.org/blog/cuina-amb-estrella/' },
    { t: 'De l’Estany als volcans: 5 escapades sense cotxe des de Banyoles', d: '2026-12-15', u: 'https://costabrava.org/blog/de-lestany-als-volcans-5-escapades-sense-cotxe-des-de-banyoles/' },
  ] },
  girona: { src: 'girona.cat', lang: 'ca', url: 'https://www.girona.cat/', section: null, kind: 'news', items: [] },
  pirinexus: { src: 'ecoviesdegirona.cat', lang: 'ca', url: 'https://www.ecoviesdegirona.cat/pirinexus', section: 'https://www.ecoviesdegirona.cat/actualitat', kind: 'news', items: [
    { t: 'El Consorci de les Vies Verdes de Girona participa en la segona edició de la fira Pedal Spain, punt de trobada del cicloturisme a Saragossa', d: null, u: 'https://www.ecoviesdegirona.cat/actualitat/ecovies-pedal-spain-2026' },
    { t: 'La nova passarel·la de la Cua del Peix millora la continuïtat al recorregut per la riba del Ter', d: null, u: 'https://www.ecoviesdegirona.cat/actualitat/passarella-cua-del-peix' },
    { t: 'Entra en funcionament la nova passarel·la que connecta Bescanó i Sant Gregori', d: null, u: 'https://www.ecoviesdegirona.cat/actualitat/passarella-bescano-sant-gregori' },
  ] },
  gastro: { src: 'gironagastronomica.cat', lang: 'ca', url: 'https://www.gironagastronomica.cat/ca/', section: 'https://www.gironagastronomica.cat/ca/noticies/', kind: 'news', items: [
    { t: 'König obre a Banyoles el seu nou restaurant', d: '2026-12-05', u: 'https://www.gironagastronomica.cat/ca/noticies/konig-obre-a-banyoles-el-seu-nou-restaurant/' },
    { t: 'La Pista i el tobogan de gel de Fira de Girona estaran oberts del 22 de desembre al 6 de gener', d: '2026-12-05', u: 'https://www.gironagastronomica.cat/ca/noticies/la-pista-i-el-tobogan-de-gel-de-fira-de-girona-estaran-oberts-del-22-de-desembre-al-6-de-gener/' },
    { t: 'Visit Pals Desembre', d: '2026-12-04', u: 'https://www.gironagastronomica.cat/ca/noticies/visit-pals-desembre/' },
  ] },
  bcn: { src: 'thisisbarcelona.com', lang: 'ca', url: 'https://thisisbarcelona.com/ca', section: 'https://thisisbarcelona.com/ca', kind: 'agenda', items: [
    { t: 'Concert “Oratori de Nadal”', d: '2026-12-18', u: 'https://thisisbarcelona.com/ca/agenda/concert-oratori-de-nadal' },
    { t: 'La Plaça de Nadal', d: '2026-12-19', u: 'https://thisisbarcelona.com/ca/agenda/la-placa-de-nadal' },
    { t: 'Drap Art Festival', d: '2026-12-19', u: 'https://thisisbarcelona.com/ca/agenda/drap-art-festival' },
  ] },
  santa: { src: 'lasantamarket.com', lang: 'ca', url: 'https://www.lasantamarket.com/ca/', section: 'https://www.lasantamarket.com/ca/news-2/', kind: 'news', items: [
    { t: 'La Santa reforça el seu compromís amb la sostenibilitat', d: null, u: 'https://www.lasantamarket.com/ca/noticias/la-santa-reforca-el-seu-compromis-amb-la-sostenibilitat/' },
    { t: 'La Santa celebra un any més la Fira d’Abril', d: null, u: 'https://www.lasantamarket.com/ca/noticias/la-santa-celebra-un-any-mes-la-fira-dabril/' },
    { t: 'El Santo Bikini només es podrà degustar a La Santa', d: null, u: 'https://www.lasantamarket.com/ca/noticias/el-santo-bikini-nomes-es-podra-degustar-a-la-santa/' },
  ] },
  fest: { src: 'caproigfestival.com', lang: null, url: 'https://caproigfestival.com/', also: { src: 'portaferrada.cat', url: 'https://portaferrada.cat/' }, section: 'https://caproigfestival.com/', kind: 'agenda', items: [
    { t: 'Cap Roig Festival 2026: Miguel Ríos', d: '2026-08-18', u: 'https://caproigfestival.com/programa/miguel-rios-2026/' },
    { t: 'Cap Roig Festival 2026: Ana Torroja', d: '2026-08-17', u: 'https://caproigfestival.com/programa/ana-torroja-2026/' },
    { t: 'Porta Ferrada 2026: Sopa de Cabra', d: '2026-07-26', u: 'https://www.portaferrada.cat/artists/sopa-de-cabra/' },
  ] },
  parcart: { src: 'parcart.net', lang: 'ca', url: 'http://www.parcart.net/', section: 'http://www.parcart.net/', kind: 'agenda', items: [
    { t: 'Tancat per vacances del 24/12 al 12/01', d: null, u: 'http://www.parcart.net/' },
    { t: 'Taller de Ceràmica, 20 de gener a les 12 h', d: null, u: 'http://www.parcart.net/' },
    { t: 'Tallers d’art a l’aire lliure, juliol 2026', d: null, u: 'http://www.parcart.net/' },
  ] },
};
