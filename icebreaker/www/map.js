/* Shared live map for Beware of ICE (v5). Leaflet 1.9.4 + OpenStreetMap tiles.
   No API key, no account. The map needs network for the Leaflet CDN and the
   OSM tiles; if Leaflet fails to load, the container is hidden and a fallback
   note is shown instead — the page still works fully without the map.
   Live tracking: navigator.geolocation.watchPosition shows the user's location
   as a marker + accuracy circle, updating in real time as they move. The map
   recentres on the FIRST fix only; after that it stays put until the
   "Centre on me" button is tapped. Tap-to-set: tapping the map reverse-geocodes
   that point (BOI.reverseGeocode, Nominatim then Photon) and calls
   opts.onPick({lat, lon, zip, area, label, city, state}). */
(function(){
  'use strict';

  var LIVE_EN = 'Live — updating as you move';
  var LIVE_ES = 'En vivo — se actualiza al moverte';
  var NOFIX_EN = 'Location not available — the map shows New York City. Tap the map to set a location, or type your ZIP.';
  var NOFIX_ES = 'Ubicación no disponible — el mapa muestra la ciudad de Nueva York. Toca el mapa para fijar una ubicación, o escribe tu código postal.';

  function el(id){ return document.getElementById(id); }

  function initMap(containerId, opts){
    opts = opts || {};
    var box = el(containerId);
    if(!box) return null;
    var fallback = el(containerId + 'Fallback');
    if(typeof L === 'undefined'){
      box.style.display = 'none';
      if(fallback) fallback.style.display = 'block';
      return null;
    }
    var map = L.map(containerId, { zoomControl: true, scrollWheelZoom: false });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).addTo(map);
    /* Default view until the first fix arrives: New York City. */
    map.setView([40.7128, -74.0060], 11);

    var marker = null, circle = null, firstFix = false;
    var statusEl = opts.statusEl ? el(opts.statusEl) : null;
    function setStatus(msg){ if(statusEl) statusEl.textContent = msg; }

    function onFix(pos){
      var lat = pos.coords.latitude, lon = pos.coords.longitude;
      var acc = pos.coords.accuracy || 0;
      if(!marker){
        marker = L.marker([lat, lon]).addTo(map);
        circle = L.circle([lat, lon], { radius: acc || 50 }).addTo(map);
      } else {
        marker.setLatLng([lat, lon]);
        circle.setLatLng([lat, lon]);
        circle.setRadius(acc || 50);
      }
      if(!firstFix){
        firstFix = true;
        map.setView([lat, lon], 15);
        setStatus(LIVE_EN + ' / ' + LIVE_ES);
      }
      if(opts.onFix) opts.onFix({ lat: lat, lon: lon, accuracy: acc });
    }

    function onErr(){
      setStatus(NOFIX_EN + ' / ' + NOFIX_ES);
    }

    var watchId = null;
    if(navigator.geolocation){
      try {
        watchId = navigator.geolocation.watchPosition(onFix, onErr, { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 });
      } catch(e){ onErr(); }
    } else {
      onErr();
    }

    map.on('click', function(e){
      var lat = e.latlng.lat, lon = e.latlng.lng;
      if(!opts.onPick) return;
      var coordLabel = lat.toFixed(5) + ', ' + lon.toFixed(5);
      if(window.BOI && window.BOI.reverseGeocode){
        window.BOI.reverseGeocode(lat, lon).then(function(r){
          if(r){
            opts.onPick({ lat: lat, lon: lon, zip: r.zip || '', area: r.area || '', label: r.label || coordLabel, city: r.city || '', state: r.state || '' });
          } else {
            opts.onPick({ lat: lat, lon: lon, zip: '', area: '', label: coordLabel, city: '', state: '' });
          }
        });
      } else {
        opts.onPick({ lat: lat, lon: lon, zip: '', area: '', label: coordLabel, city: '', state: '' });
      }
    });

    var centreBtn = opts.centreBtnId ? el(opts.centreBtnId) : null;
    if(centreBtn){
      centreBtn.addEventListener('click', function(){
        if(marker){
          map.setView(marker.getLatLng(), 15);
        } else if(navigator.geolocation){
          navigator.geolocation.getCurrentPosition(function(p){
            map.setView([p.coords.latitude, p.coords.longitude], 15);
          }, function(){});
        }
      });
    }

    return {
      map: map,
      getMarker: function(){ return marker; },
      stop: function(){ if(watchId !== null && navigator.geolocation){ try { navigator.geolocation.clearWatch(watchId); } catch(e){} } }
    };
  }

  window.BOI = window.BOI || {};
  window.BOI.initMap = initMap;
})();
