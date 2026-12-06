/* Shared reverse-geocoding for Beware of ICE (v5).
   Tries Nominatim first, then Photon (komoot.io) as a fallback.
   Returns a Promise of {zip, area, label, city, state} or null if both fail.
   Normalisation matches what the pages already do: ZIP = 5 digits,
   area = city/town/village + state.
   Privacy: the coordinates go only to these two public OpenStreetMap
   services for the lookup itself; nothing is stored anywhere. */
(function(){
  'use strict';

  function normNominatim(j){
    var a = (j && j.address) || {};
    var zip = (a.postcode || '').replace(/\D/g, '').slice(0, 5);
    var city = a.city || a.town || a.village || a.municipality || '';
    var state = a.state || '';
    var area = '';
    if(city && state) area = city + ', ' + state;
    else if(a.county && state) area = a.county + ', ' + state;
    else if(state) area = state;
    else area = city;
    var parts = [];
    if(a.road) parts.push(a.road);
    var nb = a.neighbourhood || a.suburb || a.quarter || a.city_district;
    if(nb) parts.push(nb);
    if(city) parts.push(city);
    if(state) parts.push(state);
    if(zip) parts.push(zip);
    var label = parts.length ? parts.join(', ') : (j.display_name || '');
    return { zip: zip, area: area, label: label, city: city, state: state };
  }

  function normPhoton(j){
    var f = (j && j.features && j.features[0]) || null;
    if(!f) return null;
    var p = f.properties || {};
    var zip = (p.postcode || '').replace(/\D/g, '').slice(0, 5);
    var city = p.city || p.town || p.village || '';
    var state = p.state || '';
    var area = '';
    if(city && state) area = city + ', ' + state;
    else if(state) area = state;
    else area = city;
    var parts = [];
    if(p.street) parts.push(p.street);
    if(p.district) parts.push(p.district);
    if(city) parts.push(city);
    if(state) parts.push(state);
    if(zip) parts.push(zip);
    var label = parts.length ? parts.join(', ') : (p.name || '');
    return { zip: zip, area: area, label: label, city: city, state: state };
  }

  function fetchJson(url){
    return fetch(url, { headers: { 'Accept': 'application/json' } }).then(function(r){
      if(!r.ok) throw new Error('http ' + r.status);
      return r.json();
    });
  }

  function reverseGeocode(lat, lon){
    var nom = 'https://nominatim.openstreetmap.org/reverse?format=json&lat=' + encodeURIComponent(lat) + '&lon=' + encodeURIComponent(lon) + '&zoom=18&addressdetails=1';
    var pho = 'https://photon.komoot.io/reverse?lat=' + encodeURIComponent(lat) + '&lon=' + encodeURIComponent(lon);
    return fetchJson(nom).then(function(j){
      var r = normNominatim(j);
      if(r && (r.zip || r.label)) return r;
      throw new Error('empty nominatim result');
    }).catch(function(){
      return fetchJson(pho).then(function(j){
        var r = normPhoton(j);
        return (r && (r.zip || r.label)) ? r : null;
      }).catch(function(){ return null; });
    });
  }

  /* Forward-geocode a US ZIP (Nominatim search). Used for alert markers.
     Returns a Promise of {lat, lon} or null — failures are silent by design. */
  function geocodeZip(zip){
    var url = 'https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=1&countrycodes=us&postalcode=' + encodeURIComponent(zip);
    return fetchJson(url).then(function(j){
      if(!j || !j.length) return null;
      var lat = parseFloat(j[0].lat), lon = parseFloat(j[0].lon);
      if(isNaN(lat) || isNaN(lon)) return null;
      return { lat: lat, lon: lon };
    }).catch(function(){ return null; });
  }

  window.BOI = window.BOI || {};
  window.BOI.reverseGeocode = reverseGeocode;
  window.BOI.geocodeZip = geocodeZip;
})();
