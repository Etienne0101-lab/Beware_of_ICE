/* ICEBreaker Evidence Kit (v8) — client-side, on-device report packages.
   Nothing here is uploaded to any server. A report package is built on the
   user's phone (report text + photos + video) and sent through the device's
   own share sheet, text, email, or browser. The record is preserved by the
   local download and by the recipient's copy — not by our servers.
   Recipients use ONLY channels verified in the site / sources.json.
   No phone number, email, or URL here is invented. */
(function(){
  'use strict';

  var SAFETY_NOTE = 'Before you send: make sure no faces, names, license plates, or addresses appear unless that person consents. Video is sent as recorded — your phone does not strip video metadata, so check it before you share.';

  /* Recipient directory — fixed recipients. The local rapid-response line is
     resolved dynamically by localHotlineFor() from the geocoded state/city. */
  var recipients = [
    { id: 'stopice', name: 'StopICE', label: 'StopICE — text the report (fastest)', action: 'sms', sms: '8773222299' },
    { id: 'iceout', name: 'People Over Papers', label: 'People Over Papers — submit on their form', action: 'web', url: 'https://iceout.org/en/' },
    { id: 'nijc', name: 'NIJC', label: 'NIJC — call to report, offer to send the package', action: 'tel', tel: 'tel:+17736726599', phone: '1-773-672-6599' },
    { id: 'raices', name: 'RAICES', label: 'RAICES — call to report, offer to send the package', action: 'tel', tel: 'tel:+18004092893', phone: '1-800-409-2893' },
    { id: 'reps', name: 'Your representatives', label: 'Your representatives — call your House member / Senators', sub: 'Opens the Call page', action: 'callpage', url: 'call.html' },
    { id: 'self', name: 'Email a copy to yourself', label: 'Email a copy to yourself (backup record)', action: 'mailto' }
  ];

  /* Full state name -> abbreviation, for the states with a listed line.
     Accepts an abbreviation directly as well. */
  var STATE_ABBR = {
    'illinois': 'IL', 'washington': 'WA', 'colorado': 'CO',
    'oregon': 'OR', 'california': 'CA'
  };

  function normState(state){
    if(!state) return '';
    var s = String(state).trim();
    if(/^[A-Za-z]{2}$/.test(s)) return s.toUpperCase();
    return STATE_ABBR[s.toLowerCase()] || '';
  }

  /* State-matched rapid-response hotline. state may be a full name
     ("California") or an abbreviation ("CA"). city is the geocoded city;
     area is the "City, State" string (used to catch "Orange County",
     which is a county, not a city). Returns a recipient-like object
     {id:'local', name, label, action:'tel'|'web', tel?, phone?, url?},
     or the NNIRR national list when nothing matches. */
  function localHotlineFor(state, city, area){
    var abbr = normState(state);
    var c = (city || '').trim();
    var a = (area || '').trim();
    var hasOrangeCounty = (c.toLowerCase() === 'orange county') || (/orange county/i.test(a));
    if(abbr === 'IL'){
      return { id: 'local', name: 'ICIRR — Illinois / Chicago', label: 'Your local rapid-response line', action: 'tel', tel: 'tel:+18554357693', phone: '1-855-435-7693' };
    }
    if(abbr === 'WA'){
      return { id: 'local', name: 'WAISN — Washington', label: 'Your local rapid-response line', action: 'tel', tel: 'tel:+18447243737', phone: '1-844-724-3737' };
    }
    if(abbr === 'CO'){
      return { id: 'local', name: 'Colorado Rapid Response', label: 'Your local rapid-response line', action: 'tel', tel: 'tel:+18448648341', phone: '844-864-8341' };
    }
    if(abbr === 'OR'){
      return { id: 'local', name: 'Portland Immigrant Rights Coalition', label: 'Your local rapid-response line', action: 'tel', tel: 'tel:+18886221510', phone: '1-888-622-1510' };
    }
    if(abbr === 'CA'){
      if(c.toLowerCase() === 'los angeles'){
        return { id: 'local', name: 'LARRN / CHIRLA — Los Angeles', label: 'Your local rapid-response line', action: 'tel', tel: 'tel:+18886244752', phone: '888-624-4752' };
      }
      if(c.toLowerCase() === 'san francisco'){
        return { id: 'local', name: 'SF Rapid Response', label: 'Your local rapid-response line', action: 'tel', tel: 'tel:+14152001548', phone: '415-200-1548' };
      }
      if(hasOrangeCounty){
        return { id: 'local', name: 'OC Rapid Response', label: 'Your local rapid-response line', action: 'tel', tel: 'tel:+17148811558', phone: '714-881-1558' };
      }
      return { id: 'local', name: 'CCIJ — California county directory', label: 'Find your local rapid-response line (CCIJ directory)', action: 'web', url: 'https://www.ccijustice.org/carrn' };
    }
    return { id: 'local', name: 'NNIRR — national hotline list', label: 'Find your local rapid-response line (NNIRR list)', action: 'web', url: 'https://nnirr.org/education-resources/community-resources-legal-assistance-recursos-comunitarios-asistencia-legal/immigration-hotlines-lineas-directas-de-inmigracion/' };
  }

  /* Formatted plain-text witness report. fields:
     {datetime, location, lat, lon, type, description, agents} */
  function buildReportText(f){
    f = f || {};
    var lines = ['BEWARE OF ICE — WITNESS REPORT'];
    lines.push('Date/Time: ' + (f.datetime || ''));
    var loc = (f.location || '').trim();
    if(f.lat != null && f.lon != null && isFinite(f.lat) && isFinite(f.lon)){
      loc += (loc ? ' ' : '') + '(' + f.lat + ', ' + f.lon + ')';
    }
    lines.push('Location: ' + loc);
    lines.push('Type: ' + (f.type || 'Sighting'));
    lines.push('What happened: ' + (f.description || ''));
    if(f.agents && String(f.agents).trim()){
      lines.push('Agents/vehicles (if seen): ' + String(f.agents).trim());
    }
    lines.push('Reported via ICEBreaker Evidence Kit (on-device; no server copy)');
    return lines.join('\n');
  }

  function blobToBase64(blob){
    return new Promise(function(resolve, reject){
      var reader = new FileReader();
      reader.onload = function(){
        var dataUrl = String(reader.result || '');
        var idx = dataUrl.indexOf(',');
        resolve(idx >= 0 ? dataUrl.slice(idx + 1) : dataUrl);
      };
      reader.onerror = function(){ reject(new Error('Could not read the file.')); };
      reader.readAsDataURL(blob);
    });
  }

  function copyText(text){
    if(navigator.clipboard && navigator.clipboard.writeText){
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function(resolve, reject){
      var ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); resolve(); }
      catch(e){ reject(e); }
      document.body.removeChild(ta);
    });
  }

  /* Send the report text + attached media through the native share sheet.
     Fallback chain: (1) Capacitor Share + Filesystem in the app,
     (2) navigator.share with files, (3) copy the text and tell the user to
     attach the media manually. Resolves to a status string; never fails
     silently. */
  function sharePackage(opts){
    opts = opts || {};
    var text = opts.text || '';
    var files = (opts.files || []).filter(function(f){ return !!f; });

    function capacitorShare(){
      var cap = window.Capacitor;
      if(!(cap && cap.Plugins && cap.Plugins.Share && cap.Plugins.Filesystem)) return null;
      var Share = cap.Plugins.Share;
      var Filesystem = cap.Plugins.Filesystem;
      if(files.length === 0){
        return Share.share({ title: 'ICEBreaker witness report', text: text, dialogTitle: 'Send witness report' })
          .then(function(){ return 'Share sheet opened'; });
      }
      var chain = Promise.resolve([]);
      files.forEach(function(file, i){
        chain = chain.then(function(uris){
          return blobToBase64(file).then(function(b64){
            var ext = (file.name && file.name.indexOf('.') >= 0) ? file.name.slice(file.name.lastIndexOf('.')) : '';
            var path = 'evidence-' + Date.now() + '-' + i + ext;
            return Filesystem.writeFile({ path: path, data: b64, directory: 'CACHE' })
              .then(function(res){ uris.push(res.uri); return uris; });
          });
        });
      });
      return chain.then(function(uris){
        return Share.share({ title: 'ICEBreaker witness report', text: text, files: uris, dialogTitle: 'Send witness report' });
      }).then(function(){ return 'Share sheet opened'; });
    }

    function webShare(){
      if(!(navigator.share && files.length && navigator.canShare && navigator.canShare({ files: files }))) return null;
      return navigator.share({ title: 'ICEBreaker witness report', text: text, files: files })
        .then(function(){ return 'Shared'; });
    }

    var capAttempt = null;
    try { capAttempt = capacitorShare(); } catch(e){ capAttempt = null; }
    var attempt = capAttempt;
    if(!attempt){
      try { attempt = webShare(); } catch(e){ attempt = null; }
    }
    if(attempt){
      return attempt.catch(function(){
        /* Native share failed or was dismissed — fall through to copy. */
        return copyText(text).then(function(){ return 'Copied — attach the media yourself'; });
      });
    }
    return copyText(text).then(
      function(){ return 'Copied — attach the media yourself'; },
      function(){ return 'Could not share or copy — long-press the report text to copy it manually.'; }
    );
  }

  /* Download the formatted report as a .txt file on the device.
     Returns the filename used. */
  function downloadReport(text){
    var now = new Date();
    function pad(n){ return (n < 10 ? '0' : '') + n; }
    var name = 'icebreaker-report-' + now.getFullYear() + pad(now.getMonth() + 1) + pad(now.getDate())
      + '-' + pad(now.getHours()) + pad(now.getMinutes()) + '.txt';
    var blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function(){ document.body.removeChild(a); URL.revokeObjectURL(url); }, 1000);
    return name;
  }

  window.BOI = window.BOI || {};
  window.BOI.evidence = {
    recipients: recipients,
    localHotlineFor: localHotlineFor,
    buildReportText: buildReportText,
    sharePackage: sharePackage,
    downloadReport: downloadReport,
    SAFETY_NOTE: SAFETY_NOTE
  };
})();
