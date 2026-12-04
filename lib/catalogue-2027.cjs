'use strict';
const catalog = require('../docs/catalogue-2027/tarifs-publics-projet.json');
function getPublishedServices() {
  if (catalog.status !== 'approved' || catalog.publicationAllowed !== true || catalog.taxTreatment === 'pending_validation') return [];
  return catalog.services.filter(s => s.status === 'approved').map(s => ({code:s.code,label:s.label,standardRateFrom:s.standardRateFrom}));
}
module.exports = {getPublishedServices};
