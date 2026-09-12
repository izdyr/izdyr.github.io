(function(){
"use strict";

/* =====================================================================
   CONFIG — the two things to set before this goes live
   ===================================================================== */
var ENDPOINT    = "";                  // e.g. "/api/instructor-applications"
var STORAGE_KEY = "pars.apply.v2";     // bump to invalidate saved drafts
var TOTAL       = 6;

/* Optional: drop in a Google Places key to upgrade the location field from
   ZIP lookup to full address autocomplete. Left empty, it uses the free
   Zippopotam ZIP service plus the bundled town list below — no key needed. */
var PLACES_KEY = "";

var reduce = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
var $  = function(s,c){ return (c||document).querySelector(s); };
var $$ = function(s,c){ return Array.prototype.slice.call((c||document).querySelectorAll(s)); };

var store = {
  get:function(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } },
  set:function(k,v){ try{ localStorage.setItem(k,v); return true; }catch(e){ return false; } },
  del:function(k){ try{ localStorage.removeItem(k); }catch(e){} }
};

/* =====================================================================
   OPTION DATA
   ===================================================================== */
var INSTRUMENTS = [
  "Violin","Viola","Cello","Double bass","Piano","Harpsichord","Organ","Guitar (classical)",
  "Guitar (acoustic)","Guitar (electric)","Bass guitar","Harp","Flute","Piccolo","Oboe",
  "Clarinet","Bassoon","Saxophone","Trumpet","French horn","Trombone","Tuba","Percussion",
  "Drum kit","Voice","Santur","Tar","Setar","Tonbak","Daf","Kamancheh","Ney","Oud","Qanun",
  "Accordion","Recorder","Ukulele","Mandolin","Banjo","Composition","Music theory","Conducting"
];

var TOWNS = [
  ["Manhattan","NY","10001"],["Upper West Side","NY","10024"],["Upper East Side","NY","10021"],
  ["Harlem","NY","10027"],["Greenwich Village","NY","10011"],["Chelsea","NY","10011"],
  ["Tribeca","NY","10013"],["Lower East Side","NY","10002"],["Washington Heights","NY","10032"],
  ["Brooklyn","NY","11201"],["Park Slope","NY","11215"],["Williamsburg","NY","11211"],
  ["Bushwick","NY","11221"],["Bay Ridge","NY","11209"],["Ditmas Park","NY","11226"],
  ["Brooklyn Heights","NY","11201"],["Fort Greene","NY","11217"],["Sunset Park","NY","11220"],
  ["Queens","NY","11101"],["Astoria","NY","11102"],["Long Island City","NY","11101"],
  ["Forest Hills","NY","11375"],["Flushing","NY","11354"],["Jackson Heights","NY","11372"],
  ["Bayside","NY","11361"],["Rego Park","NY","11374"],
  ["Bronx","NY","10451"],["Riverdale","NY","10471"],["Staten Island","NY","10301"],
  ["Yonkers","NY","10701"],["New Rochelle","NY","10801"],["White Plains","NY","10601"],
  ["Scarsdale","NY","10583"],["Larchmont","NY","10538"],["Rye","NY","10580"],
  ["Great Neck","NY","11021"],["Manhasset","NY","11030"],["Garden City","NY","11530"],
  ["Huntington","NY","11743"],["Port Washington","NY","11050"],["Hempstead","NY","11550"],
  ["Jersey City","NJ","07302"],["Hoboken","NJ","07030"],["Newark","NJ","07102"],
  ["Montclair","NJ","07042"],["Princeton","NJ","08540"],["Teaneck","NJ","07666"],
  ["Fort Lee","NJ","07024"],["Edison","NJ","08817"],["Summit","NJ","07901"],
  ["Stamford","CT","06901"],["Greenwich","CT","06830"],["Norwalk","CT","06850"],
  ["New Haven","CT","06510"],["Danbury","CT","06810"],
  ["Boston","MA","02108"],["Philadelphia","PA","19103"],["Washington","DC","20001"],
  ["Chicago","IL","60601"],["Los Angeles","CA","90012"],["San Francisco","CA","94102"],
  ["Seattle","WA","98101"],["Austin","TX","78701"],["Atlanta","GA","30303"],
  ["Miami","FL","33130"],["Denver","CO","80202"],["Portland","OR","97205"],
  ["Houston","TX","77002"],["Dallas","TX","75201"],["Phoenix","AZ","85004"],
  ["San Diego","CA","92101"],["Minneapolis","MN","55401"],["Nashville","TN","37203"],
  ["Baltimore","MD","21201"],["Pittsburgh","PA","15222"],["Detroit","MI","48226"]
];

var LANGUAGES  = ["English","Persian / Farsi","Spanish","Mandarin","Russian","French","Korean",
                  "Japanese","Armenian","Hebrew","Arabic","Another language"];
var GOALS      = ["Building solid fundamentals","Enjoying playing, without exams",
                  "Graded exams (ABRSM, RCM, Trinity)","School and youth orchestra auditions",
                  "Conservatory and college auditions","Competition preparation",
                  "Returning after years away","Adult beginners starting fresh",
                  "Sight-reading and theory","Improvisation","Ensemble and chamber playing",
                  "Performance nerves and stage confidence"];
var STYLES     = ["Western classical","Persian classical (radif)","Persian folk and regional",
                  "Jazz","Pop and contemporary","Musical theatre","Film and game scoring",
                  "Baroque and early music","Contemporary classical","Folk and traditional",
                  "Sacred and liturgical","Another tradition"];
var AVOID      = ["Very young beginners","Students preparing for competitions",
                  "Students who don't practise between lessons","Group settings",
                  "Online-only students","Late-evening lessons","Absolute beginners"];
var FORMATS = [
  {v:"In person, at a Pars studio", d:"We provide the room. You just turn up and teach.",
   i:"M12 3 2 9v12h20V9zm0 2.3 8 4.8V19H4v-8.9zM9 13h6v6H9z"},
  {v:"In person, at the student's home", d:"You travel to them. We'll only match you within the range you set.",
   i:"M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z"},
  {v:"Online", d:"Over Zoom, from wherever you are. Opens you up to students across the US.",
   i:"M17 10.5V7a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-3.5l4 4v-11z"},
  {v:"Small groups or classes", d:"Two to six students. Still taking shape on our side.",
   i:"M16 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm-8 0a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm0 2c-2.7 0-8 1.3-8 4v2h8v-2c0-1 .4-2.3 1.5-3.3A14 14 0 0 0 8 13zm8 0c-.3 0-.7 0-1.1.1C15.7 14 16 15.4 16 16v3h8v-2c0-2.7-5.3-4-8-4z"}
];
var START   = ["Immediately","Within a month","Within three months","Later, or unsure"];
var SOURCE  = ["Someone I know","Social media","Search","A music school","An advertisement","Somewhere else"];
var VIEWS   = [
  {v:"That suits me well",       d:"I'd rather teach than market myself."},
  {v:"I'm comfortable with it",  d:"Happy to go along with it."},
  {v:"I have some questions",    d:"Not a no — I'd want to understand it better."},
  {v:"I'd find that difficult",  d:"It's a real reservation for me."}
];
var DAYS  = ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
var SLOTS = [["Morning","Before 12"],["Afternoon","12 to 5"],["Evening","After 5"]];
var LEVELS = ["Complete beginner","Early beginner","Intermediate","Advanced",
              "Pre-conservatory","Conservatory / professional"];

/* =====================================================================
   SMALL BUILDERS
   ===================================================================== */
function chips(host, list, name){
  if(!host) return;
  host.innerHTML = list.map(function(v,i){
    var id = name+"-"+i;
    return '<label class="chip"><input type="checkbox" id="'+id+'" name="'+name+'" value="'+
      esc(v)+'"><span>'+esc(v)+'</span></label>';
  }).join("");
}
function pills(host, list, name){
  if(!host) return;
  host.innerHTML = list.map(function(v,i){
    return '<label class="chip"><input type="radio" name="'+name+'" value="'+esc(v)+
      '"><span>'+esc(v)+'</span></label>';
  }).join("");
}
function radioRows(host, list, name){
  if(!host) return;
  host.innerHTML = list.map(function(o){
    return '<label class="opt"><input type="radio" name="'+name+'" value="'+esc(o.v)+'">'+
      '<span class="opt__box"><span class="opt__dot"></span><span>'+
      '<span class="opt__t">'+esc(o.v)+'</span>'+
      '<span class="opt__d">'+esc(o.d)+'</span></span></span></label>';
  }).join("");
}
function cards(host, list, name){
  if(!host) return;
  host.innerHTML = list.map(function(o){
    return '<label class="card"><input type="checkbox" name="'+name+'" value="'+esc(o.v)+'">'+
      '<span class="card__box">'+
        '<span class="card__tick"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z"/></svg></span>'+
        '<span class="card__ico"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+o.i+'"/></svg></span>'+
        '<span class="card__t">'+esc(o.v)+'</span>'+
        '<span class="card__d">'+esc(o.d)+'</span>'+
      '</span></label>';
  }).join("");
}
function esc(s){ return String(s).replace(/[&<>"]/g,function(c){
  return {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;"}[c]; }); }


/* =====================================================================
   TAG PICKER — type to add, instead of a wall of chips
   ===================================================================== */
function TagPicker(host, pool, name, placeholder){
  if(!host) return;
  host.innerHTML =
    '<div class="tags__sel" id="'+name+'-sel"></div>'+
    '<div class="cb">'+
      '<input class="f__in" id="'+name+'-in" type="text" role="combobox" aria-expanded="false" '+
        'aria-autocomplete="list" aria-controls="'+name+'-list" autocomplete="off" '+
        'placeholder="'+esc(placeholder)+'">'+
      '<ul class="cb__list" id="'+name+'-list" role="listbox" aria-label="'+esc(placeholder)+'"></ul>'+
    '</div>'+
    '<div id="'+name+'-store" hidden></div>';

  var sel = $("#"+name+"-sel"), storeEl = $("#"+name+"-store"), input = $("#"+name+"-in");
  var chosen = [];

  function paint(){
    sel.innerHTML = chosen.map(function(v,i){
      return '<span class="tag">'+esc(v)+'<button type="button" data-rm="'+i+'" '+
        'aria-label="Remove '+esc(v)+'"><svg viewBox="0 0 24 24" aria-hidden="true">'+
        '<path d="M19 6.4 17.6 5 12 10.6 6.4 5 5 6.4 10.6 12 5 17.6 6.4 19 12 13.4 17.6 19 19 17.6 13.4 12z"/>'+
        '</svg></button></span>';
    }).join("");
    storeEl.innerHTML = chosen.map(function(v){
      return '<input type="checkbox" name="'+name+'" value="'+esc(v)+'" checked>';
    }).join("");
    save();
  }
  sel.addEventListener("click", function(e){
    var b = e.target.closest("[data-rm]"); if(!b) return;
    chosen.splice(+b.dataset.rm, 1); paint();
  });

  Combo(input, $("#"+name+"-list"), {
    empty:"Press Enter to add it as written",
    search:function(q, cb){
      var s2 = q.toLowerCase();
      cb(pool.filter(function(v){
        return v.toLowerCase().indexOf(s2) > -1 && chosen.indexOf(v) === -1;
      }).slice(0,8).map(function(v){ return {label:v, value:v}; }));
    },
    onPick:function(r){
      if(chosen.indexOf(r.value) === -1) chosen.push(r.value);
      input.value = ""; paint();
    }
  });
  input.addEventListener("keydown", function(e){
    if(e.key === "Enter"){
      e.preventDefault();
      var v = input.value.trim();
      if(v && chosen.indexOf(v) === -1){ chosen.push(v); input.value = ""; paint(); }
    }
  });

  host._set = function(list){ chosen = (list||[]).slice(); paint(); };
}

/* =====================================================================
   SLIDERS
   ===================================================================== */
function Slider(host, cfg){
  if(!host) return null;
  var dual = cfg.dual;
  var lo = cfg.lo, hi = cfg.hi;
  host.innerHTML =
    '<p class="sl__read" id="'+cfg.id+'-read"></p>'+
    '<p class="sl__sub">'+esc(cfg.sub||"")+'</p>'+
    '<div class="sl__track">'+
      '<span class="sl__rail"></span><span class="sl__fill"></span>'+
      '<input type="range" min="'+cfg.min+'" max="'+cfg.max+'" step="1" value="'+lo+'" '+
        'aria-label="'+esc(cfg.aria0||cfg.label)+'">'+
      (dual ? '<input type="range" min="'+cfg.min+'" max="'+cfg.max+'" step="1" value="'+hi+'" '+
        'aria-label="'+esc(cfg.aria1||cfg.label)+'">' : '')+
    '</div>'+
    '<div class="sl__ends"><span>'+esc(cfg.endL)+'</span><span>'+esc(cfg.endR)+'</span></div>';

  var ins  = $$("input[type=range]", host);
  var fill = $(".sl__fill", host);
  var read = $("#"+cfg.id+"-read", host);
  var span = cfg.max - cfg.min;

  function pct(v){ return ((v - cfg.min) / span) * 100; }
  function paint(){
    var a = +ins[0].value, b = dual ? +ins[1].value : +ins[0].value;
    if(dual && a > b){ var t=a; a=b; b=t; }
    fill.style.left  = (dual ? pct(a) : 0) + "%";
    fill.style.right = (100 - pct(b)) + "%";
    read.textContent = cfg.format(a, b);
  }
  ins.forEach(function(inp,idx){
    inp.addEventListener("input", function(){
      if(dual){
        // keep handles from crossing
        if(idx === 0 && +ins[0].value > +ins[1].value) ins[1].value = ins[0].value;
        if(idx === 1 && +ins[1].value < +ins[0].value) ins[0].value = ins[1].value;
      }
      paint(); save();
    });
  });
  paint();

  return {
    get:function(){
      var a = +ins[0].value, b = dual ? +ins[1].value : +ins[0].value;
      if(dual && a > b){ var t=a; a=b; b=t; }
      return dual ? [a,b] : a;
    },
    set:function(v){
      if(dual && v && v.length===2){ ins[0].value = v[0]; ins[1].value = v[1]; }
      else if(!dual && v != null){ ins[0].value = v; }
      paint();
    },
    text:function(){ var g=this.get(); return dual ? cfg.format(g[0],g[1]) : cfg.format(g,g); }
  };
}

var S = {};
function buildSliders(){
  S.years = Slider($("#slYears"), {
    id:"years", label:"Years teaching", min:0, max:35, lo:5,
    endL:"Just started", endR:"35+ years",
    sub:"Drag to roughly the right place — we're not counting.",
    format:function(a){ 
      if(a===0) return "Just getting started";
      if(a>=35) return "35+ years";
      return a + (a===1 ? " year" : " years");
    }
  });
  S.ages = Slider($("#slAges"), {
    id:"ages", label:"Ages taught", dual:true, min:4, max:75, lo:7, hi:18,
    aria0:"Youngest age you teach", aria1:"Oldest age you teach",
    endL:"4", endR:"75+",
    sub:"Only the range you'd genuinely take on — narrow is fine.",
    format:function(a,b){
      var hi = b>=75 ? "any adult age" : b;
      return "Ages " + a + " to " + hi;
    }
  });
  S.levels = Slider($("#slLevels"), {
    id:"levels", label:"Levels taught", dual:true, min:0, max:5, lo:0, hi:3,
    aria0:"Lowest level you teach", aria1:"Highest level you teach",
    endL:LEVELS[0], endR:"Professional",
    sub:"Set both ends to the same point if you teach one level only.",
    format:function(a,b){
      return a===b ? LEVELS[a] : LEVELS[a] + " to " + LEVELS[b].toLowerCase();
    }
  });
  S.travel = Slider($("#slTravel"), {
    id:"travel", label:"Travel distance", min:0, max:40, lo:10,
    endL:"Not far", endR:"40+ miles",
    sub:"We'll never send you further than this without asking.",
    format:function(a){
      if(a===0) return "Only very locally";
      if(a>=40) return "40+ miles — happy to discuss";
      return "Up to " + a + " miles";
    }
  });
  S.hours = Slider($("#slHours"), {
    id:"hours", label:"Weekly hours", min:1, max:30, lo:8,
    endL:"An hour or two", endR:"30+ hours",
    sub:"A rough ceiling, not a commitment.",
    format:function(a){
      if(a>=30) return "30+ hours a week";
      return "About " + a + (a===1 ? " hour" : " hours") + " a week";
    }
  });
}

/* =====================================================================
   COMBOBOX
   ===================================================================== */
function Combo(input, listEl, opts){
  var hi = -1, items = [];

  function close(){ listEl.classList.remove("is-open"); input.setAttribute("aria-expanded","false"); hi=-1; }
  function open(){ if(items.length){ listEl.classList.add("is-open"); input.setAttribute("aria-expanded","true"); } }

  function render(rows){
    items = rows;
    if(!rows.length){
      listEl.innerHTML = '<li class="cb__none">'+esc(opts.empty||"No matches")+'</li>';
      listEl.classList.add("is-open"); input.setAttribute("aria-expanded","true");
      return;
    }
    listEl.innerHTML = rows.map(function(r,i){
      return '<li class="cb__opt" role="option" data-i="'+i+'">'+esc(r.label)+
        (r.meta ? '<small>'+esc(r.meta)+'</small>' : '')+'</li>';
    }).join("");
    open();
  }

  function pick(i){
    var r = items[i]; if(!r) return;
    opts.onPick(r); close();
  }

  var t;
  input.addEventListener("input", function(){
    var q = input.value.trim();
    clearTimeout(t);
    if(q.length < (opts.min||1)){ close(); return; }
    t = setTimeout(function(){ opts.search(q, render); }, opts.delay||120);
  });
  input.addEventListener("keydown", function(e){
    if(!listEl.classList.contains("is-open")) return;
    if(e.key === "ArrowDown" || e.key === "ArrowUp"){
      e.preventDefault();
      hi += (e.key === "ArrowDown" ? 1 : -1);
      if(hi < 0) hi = items.length - 1;
      if(hi >= items.length) hi = 0;
      $$(".cb__opt", listEl).forEach(function(el,i){ el.classList.toggle("is-hi", i===hi); });
    } else if(e.key === "Enter"){
      if(hi >= 0){ e.preventDefault(); pick(hi); }
    } else if(e.key === "Escape"){ close(); }
  });
  listEl.addEventListener("mousedown", function(e){
    var el = e.target.closest(".cb__opt"); if(!el) return;
    e.preventDefault(); pick(+el.dataset.i);
  });
  document.addEventListener("click", function(e){
    if(!listEl.contains(e.target) && e.target !== input) close();
  });
  return { close: close };
}

var placeSet = false;
function buildCombos(){
  /* --- instruments --- */
  Combo($("#inst"), $("#instList"), {
    empty:"Type it in — we'll take it as written",
    search:function(q, cb){
      var s = q.toLowerCase();
      cb(INSTRUMENTS.filter(function(v){ return v.toLowerCase().indexOf(s) > -1; })
        .slice(0,8).map(function(v){ return {label:v, value:v}; }));
    },
    onPick:function(r){ $("#inst").value = r.value; save(); clearErr($("#inst")); }
  });

  /* --- location: ZIP lookup + bundled towns --- */
  var pIn = $("#place"), pWrap = pIn.closest(".cb");
  Combo(pIn, $("#placeList"), {
    delay:230,
    empty:"No match yet — keep typing, or enter your ZIP code",
    search:function(q, cb){
      var zip = q.match(/^\d{5}$/);
      if(zip){
        pWrap.classList.add("is-busy");
        fetch("https://api.zippopotam.us/us/" + q)
          .then(function(r){ if(!r.ok) throw 0; return r.json(); })
          .then(function(d){
            pWrap.classList.remove("is-busy");
            cb((d.places||[]).slice(0,6).map(function(p){
              return { label: p["place name"], meta: p["state abbreviation"] + " · " + q,
                       city: p["place name"], state: p["state abbreviation"], zip: q };
            }));
          })
          .catch(function(){
            pWrap.classList.remove("is-busy");
            // Offline or blocked: accept the ZIP as entered rather than blocking the applicant
            cb([{ label:"ZIP " + q, meta:"Use as entered", city:"", state:"", zip:q }]);
          });
        return;
      }
      var s = q.toLowerCase();
      cb(TOWNS.filter(function(t){ return t[0].toLowerCase().indexOf(s) === 0; })
        .slice(0,8).map(function(t){
          return { label:t[0], meta:t[1], city:t[0], state:t[1], zip:t[2] };
        }));
    },
    onPick:function(r){ setPlace(r.city, r.state, r.zip); }
  });

  $("#placeReset").addEventListener("click", function(){
    placeSet = false;
    $("#placeOut").classList.remove("is-on");
    pIn.closest(".f").style.display = "";
    pIn.value = ""; $("#placeCity").value=""; $("#placeState").value=""; $("#placeZip").value="";
    pIn.focus(); save();
  });
}

function setPlace(city, state, zip){
  placeSet = true;
  $("#placeCity").value = city || "";
  $("#placeState").value = state || "";
  $("#placeZip").value = zip || "";
  $("#place").value = city ? (city + (state ? ", " + state : "")) : ("ZIP " + zip);
  $("#placeOutT").textContent = (city ? city + ", " + state + " " : "") + (zip || "");
  $("#placeOut").classList.add("is-on");
  $("#place").closest(".f").style.display = "none";
  clearErr($("#place"));
  save();
}

/* =====================================================================
   AVAILABILITY GRID (with drag-fill and row/column toggles)
   ===================================================================== */
function buildAvail(){
  var host = $("#availGrid"); if(!host) return;
  var head = '<thead><tr><th><span class="vh">Day</span></th>' + SLOTS.map(function(s,i){
    return '<th><button type="button" class="av-hd av-col" data-col="'+i+'">'+s[0]+
      '<span class="av-hd__s">'+s[1]+'</span></button></th>';
  }).join("") + '</tr></thead>';
  var body = '<tbody>' + DAYS.map(function(d,di){
    return '<tr><th><button type="button" class="av-hd av-row" data-row="'+di+'">'+d+'</button></th>' +
      SLOTS.map(function(s,si){
        var v = d + " " + s[0];
        return '<td><label class="avail__cell"><input type="checkbox" name="avail" value="'+v+
          '" data-r="'+di+'" data-c="'+si+'" aria-label="'+v+'"><span></span></label></td>';
      }).join("") + '</tr>';
  }).join("") + '</tbody>';
  host.innerHTML = '<table>' + head + body + '</table>';

  var boxes = $$('input[name="avail"]', host);

  /* row / column toggles */
  host.addEventListener("click", function(e){
    var hd = e.target.closest(".av-col, .av-row");
    if(!hd) return;
    e.preventDefault();
    var isCol = hd.classList.contains("av-col");
    var n = +(isCol ? hd.dataset.col : hd.dataset.row);
    var group = boxes.filter(function(b){
      return +(isCol ? b.dataset.c : b.dataset.r) === n;
    });
    var allOn = group.every(function(b){ return b.checked; });
    group.forEach(function(b){ b.checked = !allOn; });
    clearErr(host); save();
  });

  /* individual cells toggle natively — we only listen to record the change */
  boxes.forEach(function(b){
    b.addEventListener("change", function(){ clearErr(host); save(); });
  });

  /* mouse drag-fill: never touches the origin cell (its native click handles that),
     and never runs on touch, where it would fight the page scroll */
  var dragging = false, mode = true;
  host.addEventListener("pointerdown", function(e){
    if(e.pointerType !== "mouse" || e.button !== 0) return;
    var cell = e.target.closest(".avail__cell"); if(!cell) return;
    dragging = true;
    mode = !$("input", cell).checked;   // read BEFORE the native click flips it
  });
  host.addEventListener("pointerover", function(e){
    if(!dragging) return;
    var cell = e.target.closest(".avail__cell"); if(!cell) return;
    var box = $("input", cell);
    if(box.checked !== mode){ box.checked = mode; }
  });
  window.addEventListener("pointerup", function(){
    if(dragging){ dragging = false; clearErr(host); save(); }
  });
}

/* =====================================================================
   REPEATERS
   ===================================================================== */
var NOW = new Date().getFullYear();
var YEARS = (function(){ var a=[]; for(var y=NOW; y>=1960; y--) a.push(String(y)); return a; })();

var REP = {
  history:{ fields:[
    {k:"org",   l:"School, studio, or 'Independent'", w:2},
    {k:"role",  l:"What you did there", w:2},
    {k:"from",  l:"From", w:1, opts:YEARS, blank:"Year"},
    {k:"to",    l:"To", w:1, opts:["Present"].concat(YEARS), blank:"Year"}
  ]},
  training:{ fields:[
    {k:"place", l:"Where", w:2},
    {k:"what",  l:"What you studied", w:2},
    {k:"year",  l:"Year finished", w:1, opts:YEARS, blank:"Year"}
  ]}
};
function repAdd(kind, data){
  var host = $("#rep" + kind.charAt(0).toUpperCase() + kind.slice(1));
  var n = $$(".rep__item", host).length + 1;
  var d = document.createElement("div");
  d.className = "rep__item";
  d.innerHTML = '<div class="rep__top"><span class="rep__n">'+n+'</span>'+
    '<button type="button" class="rep__x" data-rep-x>Remove</button></div>'+
    '<div class="grid">' + REP[kind].fields.map(function(f){
      var id = kind+"-"+n+"-"+f.k;
      var v  = (data && data[f.k]) || "";
      var ctl;
      if(f.opts){
        ctl = '<select class="f__in" id="'+id+'" data-rk="'+f.k+'">'+
          '<option value="">'+esc(f.blank)+'</option>'+
          f.opts.map(function(o){
            return '<option'+(o===v?' selected':'')+'>'+esc(o)+'</option>';
          }).join("") + '</select>';
      } else {
        ctl = '<input class="f__in" id="'+id+'" data-rk="'+f.k+'" type="text" value="'+esc(v)+'">';
      }
      return '<div class="f'+(f.w===2?' col-2':'')+'">'+
        '<label class="f__label" for="'+id+'">'+f.l+'</label>'+ ctl +'</div>';
    }).join("") + '</div>';
  host.appendChild(d);
  renumber(host);
}
function renumber(host){
  var items = $$(".rep__item", host);
  var solo = items.length === 1 && +(host.dataset.min || 0) > 0;
  items.forEach(function(el,i){
    $(".rep__n", el).textContent = i+1;
    el.dataset.solo = solo ? "1" : "0";
  });
}
function repRead(kind){
  var host = $("#rep" + kind.charAt(0).toUpperCase() + kind.slice(1));
  return $$(".rep__item", host).map(function(el){
    var o = {};
    $$("[data-rk]", el).forEach(function(i){ o[i.dataset.rk] = i.value.trim(); });
    return o;
  }).filter(function(o){ return Object.keys(o).some(function(k){ return o[k]; }); });
}

/* =====================================================================
   VALIDATION
   ===================================================================== */
function clearErr(el){
  var f = el.closest(".f") || el.closest("fieldset") || el.parentElement;
  if(f){ f.classList.remove("is-bad"); }
  if(el.setAttribute) el.setAttribute("aria-invalid","false");
}
function setErr(el, id, msg, bag){
  var f = el.closest(".f") || el.closest("fieldset");
  if(f) f.classList.add("is-bad");
  var e = $("#" + id + "-err");
  if(e){ e.textContent = msg; e.style.display = "block"; }
  if(el.setAttribute) el.setAttribute("aria-invalid","true");
  bag.push({ id:id, msg:msg, el:el });
}
var reEmail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function validate(step){
  var sec = $("#step-" + step), bag = [];
  $$(".is-bad", sec).forEach(function(e){ e.classList.remove("is-bad"); });
  $$(".f__err", sec).forEach(function(e){ e.style.display = "none"; });

  $$("[data-req]", sec).forEach(function(el){
    var id = el.id, label = el.dataset.label || id, v = (el.value||"").trim();
    if(el.type === "file"){
      if(!el.files || !el.files.length) setErr(el, id, label + " is needed to continue.", bag);
      return;
    }
    if(!v){ setErr(el, id, label + " is needed to continue.", bag); return; }
    if(el.dataset.type === "email" && !reEmail.test(v))
      setErr(el, id, "That doesn't look like a complete email address.", bag);
    if(el.dataset.type === "url" && !/^https?:\/\/.+\..+/.test(v))
      setErr(el, id, "Please include the full link, starting with https://", bag);
  });

  $$("[data-req-group]", sec).forEach(function(g){
    var id = g.id || g.getAttribute("aria-labelledby") || "group";
    var name = $("input", g) && $("input", g).name;
    var any = $$("input", g).some(function(i){ return i.checked; });
    if(!any){
      var errId = g.id || name;
      var gl = g.dataset.label || "This";
      setErr(g, errId, gl + " — please choose at least one option.", bag);
    }
  });

  $$("[data-req-check]", sec).forEach(function(c){
    if(!c.checked){
      var row = c.closest(".cbrow"); if(row) row.classList.add("is-bad");
      var e = $("#" + (c.name) + "-err") || $("#consent-err");
      if(e){ e.textContent = "Please tick this to continue."; e.style.display = "block"; }
      bag.push({ id:c.name, msg:c.dataset.label + " is needed.", el:c });
    }
  });

  // optional url fields
  $$('input[data-type="url"]:not([data-req])', sec).forEach(function(el){
    var v = (el.value||"").trim();
    if(v && !/^https?:\/\/.+\..+/.test(v))
      setErr(el, el.id, "Please include the full link, starting with https://", bag);
  });

  // history repeater needs at least one filled row
  if(step === 3 && !repRead("history").length){
    var h = $("#repHistory");
    setErr(h.closest("fieldset"), "history", "Please add at least one place you've taught.", bag);
  }

  return bag;
}

function showErrs(bag){
  var box = $("#errSum");
  if(!bag.length){ box.classList.remove("is-on"); return false; }
  $("#errSumList").innerHTML = bag.map(function(b){
    return '<li><a href="#" data-go="'+b.id+'">'+esc(b.msg)+'</a></li>';
  }).join("");
  box.classList.add("is-on");
  box.focus();
  window.scrollTo({ top: box.getBoundingClientRect().top + window.scrollY - 130,
                    behavior: reduce ? "auto" : "smooth" });
  return true;
}
$("#errSumList").addEventListener("click", function(e){
  var a = e.target.closest("[data-go]"); if(!a) return;
  e.preventDefault();
  var t = document.getElementById(a.dataset.go) || $('[name="'+a.dataset.go+'"]');
  if(t){ (t.focus ? t : t).focus(); t.scrollIntoView({ block:"center",
    behavior: reduce ? "auto" : "smooth" }); }
});

/* =====================================================================
   STEP MACHINE
   ===================================================================== */
var cur = 1, seen = 1;
var NAMES = ["You","Playing","History","Recordings","Teaching","Practical"];

function buildRail(){
  $("#railSteps").innerHTML = NAMES.map(function(n,i){
    return '<button type="button" class="rail__step" role="listitem" data-go-step="'+(i+1)+
      '"><span class="rail__bar"><i></i></span><span class="rail__name">'+n+'</span></button>';
  }).join("");
  $("#railSteps").addEventListener("click", function(e){
    var b = e.target.closest("[data-go-step]"); if(!b) return;
    if(b.dataset.reachable !== "1") return;
    go(+b.dataset.goStep);
  });
}
function paintRail(){
  $$("#railSteps .rail__step").forEach(function(b,i){
    var n = i + 1;
    b.dataset.state = n < cur ? "done" : (n === cur ? "now" : "todo");
    b.dataset.reachable = n <= seen ? "1" : "0";
  });
}
function go(n, skipValidate){
  if(n > cur && !skipValidate){
    var bag = validate(cur);
    if(showErrs(bag)) return;
  }
  $("#errSum").classList.remove("is-on");
  $$(".step").forEach(function(s){ s.classList.remove("is-live"); });
  var el = $("#step-" + n);
  if(!el) return;
  el.classList.add("is-live");
  cur = n; seen = Math.max(seen, n);
  paintRail();
  $("#back").hidden = (n === 1);
  $("#next").textContent = n === TOTAL ? "Send application" : "Continue";
  if(n === TOTAL) buildReview();
  window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
  save();
}

$("#next").addEventListener("click", function(){
  if(cur < TOTAL) return go(cur + 1);
  var bag = validate(TOTAL);
  if(showErrs(bag)) return;
  submit();
});
$("#back").addEventListener("click", function(){ if(cur > 1) go(cur - 1, true); });

/* =====================================================================
   REVIEW
   ===================================================================== */
function grab(name){
  return $$('[name="'+name+'"]:checked').map(function(i){ return i.value; });
}
function val(id){ var e = $("#"+id); return e ? e.value.trim() : ""; }

function buildReview(){
  var loc = $("#placeCity").value
    ? $("#placeCity").value + ", " + $("#placeState").value + " " + $("#placeZip").value
    : $("#placeZip").value;
  var secs = [
    ["You", 1, [
      ["Name", val("firstName") + " " + val("lastName")],
      ["Email", val("email")],
      ["Phone", val("phone")],
      ["Based in", loc],
      ["Right to work", grab("rightToWork")[0]]
    ]],
    ["Playing", 2, [
      ["Instrument", val("inst")],
      ["Teaching for", S.years && S.years.text()],
      ["Also teaches", grab("otherInstruments").join(", ")],
      ["Languages", grab("languages").join(", ")]
    ]],
    ["History", 3, [
      ["CV", ($("#cv").files[0] || {}).name],
      ["Taught at", repRead("history").map(function(r){ return r.org; }).filter(Boolean).join(", ")],
      ["Training", repRead("training").map(function(r){ return r.place; }).filter(Boolean).join(", ")],
      ["Links", (function(){
        var n = val("otherLinks").split("\n").filter(Boolean).length;
        return n ? (n + (n===1 ? " link" : " links")) : "";
      })()]
    ]],
    ["Recordings", 4, [
      ["Performance", val("video1")],
      ["Second link", val("video2")]
    ]],
    ["Teaching", 5, [
      ["Ages", S.ages && S.ages.text()],
      ["Levels", S.levels && S.levels.text()],
      ["Best at", grab("goals").join(", ")],
      ["Styles", grab("styles").join(", ")],
      ["Rather not", grab("avoid").join(", ")]
    ]],
    ["Practical", 6, [
      ["Formats", grab("formats").join(", ")],
      ["Travel", grab("formats").some(function(f){ return /student's home/.test(f); })
                  ? (S.travel && S.travel.text()) : ""],
      ["Hours", S.hours && S.hours.text()],
      ["Start", grab("startWhen")[0]],
      ["Free", grab("avail").length + " slots"],
      ["On matching", grab("assignmentView")[0]],
      ["On set rates", grab("rateView")[0]]
    ]]
  ];
  $("#review").innerHTML = secs.map(function(s){
    var rows = s[2].filter(function(r){ return r[1]; });
    if(!rows.length) return "";
    return '<div class="review__sec">'+esc(s[0])+
      '<button type="button" data-edit="'+s[1]+'">Edit</button></div>' +
      rows.map(function(r){
        return '<div class="review__row"><span class="review__k">'+esc(r[0])+
          '</span><span class="review__v">'+esc(r[1])+'</span></div>';
      }).join("");
  }).join("");
}
$("#review").addEventListener("click", function(e){
  var b = e.target.closest("[data-edit]"); if(!b) return;
  go(+b.dataset.edit, true);
});

/* =====================================================================
   STORAGE
   ===================================================================== */
var saveT;
function save(){
  clearTimeout(saveT);
  saveT = setTimeout(function(){
    var d = { step:cur, seen:seen, at:Date.now(), text:{}, checks:{}, sliders:{},
              rep:{ history:repRead("history"), training:repRead("training") },
              place:{ city:$("#placeCity").value, state:$("#placeState").value, zip:$("#placeZip").value } };
    $$("#app input[type=text],#app input[type=email],#app input[type=tel],#app input[type=url],#app textarea")
      .forEach(function(i){ if(i.value) d.text[i.id || i.name] = i.value; });
    $$("#app input[type=checkbox],#app input[type=radio]").forEach(function(i){
      if(i.checked){ (d.checks[i.name] = d.checks[i.name] || []).push(i.value); }
    });
    Object.keys(S).forEach(function(k){ if(S[k]) d.sliders[k] = S[k].get(); });
    if(store.set(STORAGE_KEY, JSON.stringify(d))){
      var s = $("#railSave"); s.classList.add("is-on");
      clearTimeout(s._t); s._t = setTimeout(function(){ s.classList.remove("is-on"); }, 1500);
    } else {
      $("#footNote").textContent = "We can't save on this device — please finish in one sitting.";
    }
  }, 420);
}

function restore(d){
  Object.keys(d.text || {}).forEach(function(k){
    var e = document.getElementById(k) || $('[name="'+k+'"]');
    if(e) e.value = d.text[k];
  });
  Object.keys(d.checks || {}).forEach(function(n){
    d.checks[n].forEach(function(v){
      var e = $$('[name="'+n+'"]').filter(function(i){ return i.value === v; })[0];
      if(e) e.checked = true;
    });
  });
  Object.keys(d.sliders || {}).forEach(function(k){ if(S[k]) S[k].set(d.sliders[k]); });
  var oi = $("#otherInstruments");
  if(oi && oi._set) oi._set((d.checks||{}).otherInstruments || []);
  ["history","training"].forEach(function(kind){
    var rows = (d.rep && d.rep[kind]) || [];
    var host = $("#rep" + kind.charAt(0).toUpperCase() + kind.slice(1));
    host.innerHTML = "";
    rows.forEach(function(r){ repAdd(kind, r); });
    if(!rows.length && +host.dataset.min > 0) repAdd(kind);
  });
  if(d.place && (d.place.zip || d.place.city)) setPlace(d.place.city, d.place.state, d.place.zip);
  seen = d.seen || 1;
  syncConditionals();
  go(d.step || 1, true);
}

/* =====================================================================
   CONDITIONALS
   ===================================================================== */
function syncConditionals(){
  var travel = grab("formats").some(function(f){ return /student's home/.test(f); });
  $("#travelWrap").classList.toggle("is-open", travel);
  $("#langOtherWrap").classList.toggle("is-open",
    grab("languages").indexOf("Another language") > -1);
  $("#styleOtherWrap").classList.toggle("is-open",
    grab("styles").indexOf("Another tradition") > -1);
}

/* =====================================================================
   SUBMIT
   ===================================================================== */
function submit(){
  var btn = $("#next");
  btn.disabled = true; btn.textContent = "Sending…";
  var fd = new FormData($("#app"));
  fd.set("ages", JSON.stringify(S.ages.get()));
  fd.set("levels", JSON.stringify(S.levels.get().map(function(i){ return LEVELS[i]; })));
  fd.set("yearsTeaching", S.years.get());
  fd.set("weeklyHours", S.hours.get());
  fd.set("travelMiles", S.travel ? S.travel.get() : "");
  fd.set("history", JSON.stringify(repRead("history")));
  fd.set("training", JSON.stringify(repRead("training")));

  function done(){
    store.del(STORAGE_KEY);
    $("#app").style.display = "none";
    $("#rail").style.display = "none";
    $("#sent").classList.add("is-live");
    $("#sent").focus();
    window.scrollTo({ top:0, behavior: reduce ? "auto" : "smooth" });
  }
  if(!ENDPOINT){ setTimeout(done, 500); return; }
  fetch(ENDPOINT, { method:"POST", body:fd })
    .then(function(r){ if(!r.ok) throw 0; done(); })
    .catch(function(){
      btn.disabled = false; btn.textContent = "Send application";
      $("#footNote").textContent = "That didn't send. Your answers are safe — please try again.";
    });
}

/* =====================================================================
   BOOT
   ===================================================================== */
function boot(){
  TagPicker($("#otherInstruments"), INSTRUMENTS, "otherInstruments",
    "Type to add — you can add as many as you like");
  chips($("#languages"), LANGUAGES, "languages");
  chips($("#goals"), GOALS, "goals");
  chips($("#styles"), STYLES, "styles");
  chips($("#avoid"), AVOID, "avoid");
  cards($("#formats"), FORMATS, "formats");
  pills($("#startWhen"), START, "startWhen");
  pills($("#source"), SOURCE, "source");
  radioRows($("#assignmentView"), VIEWS, "assignmentView");
  radioRows($("#rateView"), VIEWS, "rateView");
  buildAvail();
  buildSliders();
  buildCombos();
  buildRail();

  document.addEventListener("change", function(e){
    if(e.target.matches("input,select,textarea")){ syncConditionals(); save(); clearErr(e.target); }
  });
  document.addEventListener("input", function(e){
    if(e.target.matches("input[type=text],input[type=email],input[type=tel],input[type=url],textarea")) save();
  });

  // repeaters
  document.addEventListener("click", function(e){
    var add = e.target.closest("[data-rep-add]");
    if(add){ repAdd(add.dataset.repAdd); save(); return; }
    var x = e.target.closest("[data-rep-x]");
    if(x){ var item = x.closest(".rep__item"), host = item.parentElement;
      item.remove(); renumber(host); save(); }
  });

  // CV drop
  var drop = $("#cvDrop"), cv = $("#cv");
  ["dragenter","dragover"].forEach(function(t){
    drop.addEventListener(t, function(e){ e.preventDefault(); drop.classList.add("is-over"); });
  });
  ["dragleave","drop"].forEach(function(t){
    drop.addEventListener(t, function(e){ e.preventDefault(); drop.classList.remove("is-over"); });
  });
  drop.addEventListener("drop", function(e){
    if(e.dataTransfer.files.length){ cv.files = e.dataTransfer.files; cvPaint(); }
  });
  cv.addEventListener("change", cvPaint);
  function cvPaint(){
    var f = cv.files[0];
    if(!f){ drop.classList.remove("is-set"); return; }
    drop.classList.add("is-set");
    $("#cvT").textContent = f.name;
    $("#cvD").textContent = Math.round(f.size/1024) + " KB · choose a different file";
    clearErr(cv); save();
  }

  // saved draft?
  var raw = store.get(STORAGE_KEY), draft = null;
  try{ draft = raw ? JSON.parse(raw) : null; }catch(e){}
  if(draft && draft.at){
    var days = Math.floor((Date.now() - draft.at) / 86400000);
    $("#resumeWhen").textContent = days < 1 ? "Started today." :
      days === 1 ? "Started yesterday." : "Started " + days + " days ago.";
    $("#resume").hidden = false;
    $("#resumeGo").addEventListener("click", function(){
      $("#resume").hidden = true; restore(draft);
    });
    $("#resumeClear").addEventListener("click", function(){
      store.del(STORAGE_KEY); $("#resume").hidden = true;
    });
    repAdd("history");
    go(1, true);
  } else {
    repAdd("history");
    go(1, true);
  }
}

function start(){
  boot();
  /* the arrival animation waits for this — building the form is the expensive
     part, and starting the reveal before it finishes makes the blur stutter */
  document.dispatchEvent(new Event("pars:ready"));
}
if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
else start();

})();
