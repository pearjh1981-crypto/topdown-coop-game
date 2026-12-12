const socket = io({ autoConnect: false });
let authToken = localStorage.getItem("starlightToken") || "";
let currentWeapon = "staff";
let facing = 1, movingNow = false, lastFrameAt = 0;
const weaponStats = { sword: { range: 105, cooldown: 650, label: "닳은 검 · 근거리" }, staff: { range: 310, cooldown: 950, label: "낡은 마법 지팡이 · 범위 공격" }, bow: { range: 500, cooldown: 800, label: "해진 활 · 장거리" } };
// Vector-traced from the supplied hero reference; all shapes are rendered by Canvas.
const HERO_REFERENCE_SILHOUETTE = new Path2D("M205,18L199,24L197,28L196,35L195,36L195,51L193,53L184,53L183,54L180,54L171,57L157,64L127,84L112,92L110,92L104,95L97,96L96,97L91,97L90,98L82,99L78,102L76,106L76,114L78,120L82,128L93,143L89,147L80,153L71,162L69,166L69,171L72,177L80,185L86,189L101,196L100,198L100,202L99,203L99,209L98,210L97,227L101,232L113,232L114,231L115,232L115,245L116,246L116,250L121,260L125,265L130,269L130,270L124,274L121,277L119,281L119,290L122,296L120,299L109,306L99,315L87,316L86,317L82,317L81,318L78,318L77,319L74,319L73,320L70,320L64,322L49,329L38,336L28,344L4,368L2,372L2,381L3,383L9,388L15,390L18,390L22,392L25,392L29,394L32,394L35,396L39,397L42,400L42,403L44,409L53,426L62,437L68,442L74,445L84,445L91,441L100,434L106,431L112,431L126,436L130,436L131,437L131,443L134,447L137,448L148,448L149,449L146,453L138,470L138,481L139,483L143,487L148,489L157,490L158,491L166,491L167,492L189,492L190,491L209,490L210,489L215,489L221,487L228,481L230,474L239,464L241,460L244,457L245,454L248,451L249,448L252,445L255,445L256,444L265,444L266,443L269,443L271,446L271,453L272,454L273,463L277,472L277,474L279,477L279,479L282,482L288,485L294,487L303,488L304,489L311,489L312,490L355,490L356,489L364,489L365,488L372,487L376,485L382,479L383,476L383,465L381,460L374,452L366,447L363,438L368,434L369,432L369,426L361,410L350,394L354,390L366,393L367,394L367,401L369,405L377,412L385,416L387,418L395,421L405,421L410,418L414,413L418,405L420,398L430,393L439,383L443,373L443,362L442,361L446,355L448,355L461,362L467,364L472,364L477,362L484,355L485,352L491,344L495,335L495,332L493,327L490,324L487,323L485,320L500,296L501,293L505,288L508,281L510,279L520,261L522,259L525,252L530,245L542,223L546,219L550,217L554,212L554,209L555,208L554,169L553,168L552,144L551,143L551,135L550,134L550,128L549,125L544,119L539,118L538,119L532,120L518,127L509,130L507,132L505,132L492,139L490,139L475,147L473,147L465,151L460,156L459,160L452,174L452,176L436,210L433,219L429,226L426,235L418,251L418,253L412,265L412,267L410,270L407,279L405,281L404,280L394,280L389,283L383,294L379,309L381,315L390,323L389,324L381,323L375,312L363,301L371,289L371,279L366,269L363,266L357,263L358,260L358,254L359,253L359,236L368,233L373,228L381,213L385,196L386,195L388,196L395,196L400,193L403,187L404,176L405,175L405,149L404,148L404,143L403,142L403,138L402,137L401,131L399,128L398,124L394,118L385,111L376,108L374,106L374,89L373,88L373,85L370,76L365,66L361,60L355,54L350,51L341,51L339,52L334,57L331,64L329,65L316,56L300,48L298,46L292,44L276,36L266,33L256,28L253,28L250,26L232,20L229,20L225,18L217,17L216,16L211,16Z");
const HERO_REFERENCE_LAYERS = [
  ["#000000", new Path2D("M325,210L316,212L310,218L307,227L307,246L311,256L318,261L326,261L330,259L335,254L337,250L339,240L339,229L337,220L332,213ZM322,218L326,219L330,223L332,230L331,245L325,253L320,253L316,249L314,243L315,226L317,222ZM236,210L227,214L224,217L220,227L220,246L223,254L228,259L232,261L242,261L247,259L254,251L256,244L256,225L253,218L248,213L244,211ZM237,218L242,219L247,224L249,230L249,239L247,247L244,251L239,254L234,253L230,249L228,244L228,228L229,225L233,220ZM208,18L204,20L199,25L197,29L195,39L195,52L194,53L184,54L171,58L155,66L136,79L112,93L96,98L82,100L77,106L78,118L84,130L94,143L73,160L70,166L70,171L75,180L87,189L96,192L102,196L99,208L98,227L103,232L108,231L115,231L116,232L116,238L115,239L118,252L122,260L131,270L125,274L120,281L119,286L123,296L120,300L104,311L99,316L82,318L61,324L54,327L38,337L20,352L6,367L2,374L3,381L10,388L18,389L39,396L43,400L43,403L47,414L55,428L64,438L74,444L79,445L84,444L101,432L106,430L110,430L131,436L132,437L132,443L134,446L149,447L150,449L140,467L138,475L140,483L147,488L155,490L164,490L165,491L195,491L196,490L206,490L219,487L223,485L228,480L229,474L235,468L248,448L252,444L265,443L266,442L269,442L271,444L272,453L277,472L281,480L285,483L303,488L318,489L319,490L358,489L374,485L380,480L383,472L382,465L378,457L365,447L362,438L367,434L368,425L358,407L349,394L354,389L366,392L368,394L369,403L377,411L383,415L395,420L405,420L411,416L419,399L422,396L429,393L438,383L441,377L443,368L442,360L446,354L467,363L472,363L480,359L491,342L494,335L492,327L487,324L484,320L508,281L540,224L543,220L549,217L552,214L554,209L554,176L553,175L551,141L548,125L545,121L540,119L532,121L507,133L496,137L473,149L471,149L465,152L461,156L458,165L425,237L423,244L406,281L394,281L388,286L381,302L381,313L384,318L391,322L392,324L391,325L381,324L373,311L362,301L363,298L369,293L371,289L371,281L364,268L356,263L357,252L358,251L358,236L360,234L367,233L376,223L381,213L385,196L386,195L395,196L401,191L404,179L405,154L401,135L395,121L388,114L377,109L374,106L373,86L364,66L354,54L348,51L344,51L339,53L334,58L331,65L329,66L306,51L285,41L269,35L267,33L261,32L253,28L217,17ZM151,474L157,463L175,463L176,462L204,462L215,473L215,475L213,477L204,479L160,479L159,478L154,478ZM370,471L369,475L363,478L342,479L341,480L313,479L297,475L299,473L327,460L349,459L350,458L360,459L367,465ZM354,447L352,450L321,453L291,465L289,465L287,463L285,456L285,453L287,451L320,434L327,436L348,438L351,440ZM234,450L225,462L223,462L210,455L201,455L200,454L161,455L160,454L164,444L167,442L182,439L188,439L189,438L205,437L212,434L222,440ZM218,424L230,407L239,407L240,408L256,409L263,414L271,414L272,415L292,415L293,414L304,414L308,412L314,421L316,427L284,442L282,439L280,429L266,429L265,430L250,431L241,440L239,440L229,432L219,426ZM317,409L321,407L341,404L348,413L355,426L353,428L329,427L325,423ZM219,406L211,418L203,427L179,429L161,433L150,437L147,436L151,426L154,423L164,422L176,417L187,407L192,399L216,404ZM387,385L400,392L407,394L409,396L405,405L401,409L389,404L381,398L380,396ZM313,382L318,380L331,380L333,382L337,395L334,397L314,400L313,399ZM124,394L125,386L127,383L146,378L168,378L180,381L183,385L182,392L179,398L169,407L157,411L142,410L131,405L127,401ZM199,388L205,376L227,378L228,379L253,380L255,382L255,399L254,400L245,400L244,399L227,397L200,391ZM263,376L267,372L300,372L305,376L305,383L306,384L306,397L304,404L299,407L270,407L265,405L263,402ZM339,359L350,362L350,373L346,379L344,378L340,364L338,361ZM198,355L199,358L197,362L197,365L195,370L193,371L192,370L191,360L195,356ZM398,348L400,347L406,348L423,357L429,362L430,364L429,372L426,378L420,384L416,386L408,386L397,381L390,375L388,371L388,363L391,356ZM128,369L134,358L144,347L150,347L170,354L180,361L182,367L182,371L180,373L169,370L148,370L147,371L129,373ZM208,363L215,339L221,340L244,349L286,358L293,358L318,342L322,348L328,370L326,372L312,373L309,369L303,366L263,366L256,372L248,372L247,371L213,369L208,367ZM394,336L395,338L384,348L380,355L377,366L379,379L378,380L368,380L363,378L360,375L360,366L363,355L369,344L379,335ZM408,338L411,334L415,334L431,343L434,346L434,348L431,351L426,350L410,341ZM353,310L364,320L368,326L368,330L348,350L346,350L336,343L328,335L328,333ZM131,308L132,309L127,315L122,326L123,338L130,345L121,356L117,363L117,367L113,382L112,397L116,408L123,415L130,419L138,421L140,423L137,427L118,419L102,418L94,421L82,430L80,430L73,425L65,416L56,400L54,390L45,384L30,379L19,377L17,374L32,358L55,341L80,331L99,327L105,327L109,325L124,312ZM134,333L135,325L144,312L154,303L164,298L172,298L185,302L201,311L210,320L205,329L197,337L184,345L174,345L164,342L160,342L138,336ZM397,293L400,291L403,291L443,314L480,332L481,336L471,351L468,353L454,347L431,333L394,313L391,308ZM133,288L133,285L140,279L146,276L167,270L185,270L210,278L241,286L251,287L257,289L263,289L264,290L271,290L272,291L305,290L326,285L350,276L353,276L357,283L356,287L341,305L319,327L292,348L284,348L253,341L220,329L219,327L221,323L221,316L216,308L206,300L190,292L176,288L160,288L150,292L141,299L137,295ZM186,221L188,224L187,225L187,240L185,249L180,242L174,228ZM133,224L141,217L153,214L155,219L155,226L158,233L163,232L167,233L177,258L176,259L159,260L150,263L140,259L133,252L129,243L129,233ZM197,215L200,212L229,198L258,181L259,182L259,204L260,205L261,225L263,229L269,230L288,222L302,213L312,205L326,189L330,186L336,195L348,219L347,252L345,262L341,269L333,272L313,277L308,277L301,279L290,279L289,280L268,279L267,278L247,276L197,263L195,261ZM535,132L537,136L540,170L541,171L542,207L536,210L531,216L497,276L471,318L420,291L417,288L418,284L449,215L471,162L496,149ZM94,113L98,111L109,109L129,100L155,83L177,71L189,68L214,68L212,60L212,36L214,33L218,33L246,42L279,55L308,70L332,88L338,83L345,69L347,68L354,81L359,96L360,107L357,117L372,121L377,124L383,130L387,138L390,153L390,178L388,180L375,173L374,183L370,200L366,211L361,219L356,212L355,208L335,169L332,169L325,179L302,201L282,214L271,218L269,209L269,159L268,159L248,174L218,193L180,214L166,220L164,217L164,205L165,204L166,191L175,164L184,147L172,158L163,171L157,185L154,202L137,206L130,210L123,217L117,219L112,219L111,218L112,209L121,173L111,183L109,183L97,178L86,169L115,145L99,124L94,115Z")],
  ["#2F2024", new Path2D("M220,423L220,425L231,432L239,439L249,430L259,429L260,428L279,427L282,429L284,440L286,440L315,426L308,414L302,416L265,416L260,414L256,410L234,409L233,408L231,408L227,412Z")],
  ["#3F2529", new Path2D("M368,470L366,466L359,460L333,461L332,462L325,462L301,474L301,475L311,477L320,477L321,478L348,478L349,477L360,477L367,475ZM186,223L176,228L181,241L184,244L185,242ZM88,168L92,173L107,181L111,181L118,173L121,171L123,172L114,207L113,218L122,216L128,210L138,204L153,201L153,195L155,187L162,170L173,155L183,146L186,147L178,161L171,178L168,189L167,201L166,202L166,219L192,206L232,183L253,169L268,157L271,159L271,214L272,217L288,209L305,197L325,177L333,167L339,173L361,217L369,198L373,179L373,173L375,171L388,178L389,160L388,163L384,157L375,148L356,137L359,121L362,119L356,119L353,116L349,117L335,146L329,156L321,165L306,172L282,179L278,178L282,148L283,147L283,140L284,139L284,127L283,126L226,144L195,159L193,159L192,157L194,152L194,148L199,134L207,126L218,119L227,115L222,103L218,102L181,115L157,120L119,119L118,118L111,118L96,115L95,114L96,113L95,114L100,123L117,145L101,159Z")],
  ["#4C3639", new Path2D("M153,473L154,476L159,477L179,477L180,478L206,477L213,475L212,471L205,464L157,465ZM126,395L128,400L132,404L138,407L146,409L159,409L170,405L178,397L181,390L181,384L178,382L170,380L144,380L143,381L138,381L127,385ZM169,356L169,362L167,369L173,369L180,371L179,362L174,358ZM399,349L394,354L390,362L390,372L391,374L398,380L407,384L417,384L425,377L427,373L428,363L425,360L407,350ZM392,337L386,337L385,336L379,337L370,345L363,360L362,376L371,379L378,378L376,374L377,358L383,347L393,338Z")],
  ["#A31F2F", new Path2D("M340,361L346,377L348,374L348,364L349,363ZM197,357L193,360L194,369ZM121,325L92,354L83,367L75,383L71,395L70,405L69,406L69,417L68,418L80,428L83,428L91,421L104,416L113,416L136,425L138,424L138,423L131,421L122,416L115,409L111,401L111,384L115,365L120,355L128,346L121,337L120,334ZM352,290L327,301L308,307L289,311L298,324L296,327L290,329L275,329L260,326L232,315L214,305L221,312L223,316L223,322L221,326L222,328L248,338L290,347L300,341L317,327L341,303Z")],
  ["#633C3B", new Path2D("M394,390L395,391L394,392L395,399L392,404L398,407L401,403L404,403L407,396ZM389,387L387,387L385,390L386,389L388,392L387,396L385,398L384,397L385,398L384,399L387,401L386,400L391,394L390,392L391,390ZM410,338L411,340L428,349L431,349L433,347L428,343L413,335ZM361,120L357,137L363,139L374,146L383,154L388,161L387,145L385,137L382,131L376,125L370,122ZM97,113L108,116L122,117L123,118L136,118L137,119L162,118L180,114L221,100L228,115L206,128L200,134L195,149L194,158L211,149L228,142L271,128L284,125L285,126L285,143L279,174L279,178L305,171L322,163L324,161L337,140L349,115L354,115L355,116L358,108L358,99L354,85L348,72L346,70L340,83L334,89L331,89L307,71L284,59L247,44L215,34L214,35L213,52L216,68L214,70L188,70L179,72L161,81L125,104L111,110Z")],
  ["#854531", new Path2D("M403,404L401,404L399,407L401,407ZM386,390L382,396L383,398L387,394ZM391,389L392,394L387,400L392,403L394,399L393,397L393,392L394,391ZM274,382L274,396L294,396L294,382ZM330,381L315,383L315,398L335,395L332,384ZM201,387L201,390L237,397L252,398L253,399L253,382L242,382L241,381L230,381L229,380L205,378Z")],
  ["#F92B5A", new Path2D("M322,220L319,222L317,226L316,243L317,247L320,251L325,251L329,245L330,230L328,223L326,221ZM240,220L235,221L231,225L230,228L230,245L232,249L237,252L241,251L245,247L247,238L247,232L245,224Z")],
  ["#EA3541", new Path2D("M129,311L107,328L79,333L55,343L44,350L31,361L19,375L36,379L52,386L56,391L57,398L61,407L68,417L68,406L69,405L70,395L74,383L82,367L97,347L121,324L124,317ZM135,289L138,294L142,297L152,289L161,286L174,286L192,291L206,298L216,306L218,306L224,310L248,321L269,327L290,328L296,326L297,324L288,312L289,310L315,304L337,296L352,289L355,286L355,283L353,278L350,278L325,287L304,292L273,293L272,292L265,292L229,285L185,272L167,272L151,276L138,282L135,285Z")],
  ["#756A78", new Path2D("M511,172L452,304L453,307L471,316L508,254L528,218L534,210L530,205Z")],
  ["#908594", new Path2D("M348,440L327,438L320,436L287,453L287,456L289,463L292,463L321,451L352,448ZM232,450L218,439L212,436L206,439L188,440L167,444L162,452L163,453L203,452L204,453L210,453L223,460L225,460ZM320,410L320,412L329,425L353,426L341,406L330,407ZM216,406L214,407L212,405L192,401L189,407L176,419L164,424L154,425L149,435L174,428L203,425L215,410ZM208,320L205,319L201,313L200,314L199,313L198,315L196,314L183,325L171,330L155,331L136,327L136,333L164,341L174,343L184,343L197,335L206,325Z")],
  ["#A396A2", new Path2D("M131,366L134,371L139,370L141,368L147,369L148,367L154,367L155,368L162,367L161,366L165,365L166,362L167,364L167,358L166,357L167,356L160,352L158,353L157,351L146,349L139,354L139,356L136,358ZM215,343L210,365L215,367L230,368L233,348L235,347L232,347L221,342L216,344ZM353,312L330,334L340,344L346,348L349,347L366,329L366,326L362,320Z")],
  ["#E08F49", new Path2D("M437,333L438,336L466,351L468,351L475,342L475,340L447,326L445,324L443,324Z")],
  ["#B0A7B3", new Path2D("M131,367L130,371L133,371ZM166,363L165,366L162,366L163,367L162,368L159,368L166,368ZM216,341L216,343L219,342ZM534,136L511,170L492,173L484,176L466,218L434,287L434,289L430,295L449,305L451,304L510,170L512,171L534,209L540,206L540,186L539,185L538,161L537,160L537,152Z")],
  ["#FABD63", new Path2D("M265,377L265,402L267,404L270,405L299,405L303,402L304,391L303,390L303,376L300,374L267,374ZM272,383L274,381L279,381L280,380L295,381L296,382L296,396L294,398L274,398L272,396ZM397,297L393,308L396,312L436,334L440,326L443,323L445,323L476,340L479,336L478,333L441,315L403,293L400,293Z")],
  ["#D5CBD2", new Path2D("M326,370L325,364L318,344L304,354L293,360L286,360L285,359L264,356L235,348L231,368L256,370L259,366L263,364L286,363L287,364L303,364L308,366L312,371ZM197,311L195,309L180,302L171,300L164,300L154,305L143,316L137,326L151,329L169,329L182,324L188,320Z")],
  ["#FBCAA9", new Path2D("M135,224L131,233L131,243L134,250L139,256L150,261L165,257L175,257L169,245L166,235L165,234L158,235L155,232L153,227L152,216L143,218ZM199,215L197,261L238,272L253,275L259,275L260,276L267,276L268,277L300,277L301,276L313,275L339,268L343,262L344,252L345,251L346,219L330,188L305,213L290,223L269,232L263,231L259,226L258,209L257,208L257,183L231,199ZM322,208L331,210L337,216L341,228L341,241L339,250L337,254L330,261L326,263L318,263L314,261L307,253L305,246L305,227L307,220L316,210ZM236,208L241,208L250,212L254,216L258,225L258,245L256,251L250,259L243,263L232,263L225,259L221,254L218,246L218,226L222,217L227,212Z")],
  ["#F5F2F2", new Path2D("M534,134L492,154L490,154L473,163L428,268L419,287L420,289L430,294L483,175L486,173L490,173L505,169L510,169Z")],
];
const weaponSprite = new Image();
weaponSprite.src = "/weapons.svg";
const WEAPON_FRAME_X = { sword: 0, staff: 128, bow: 256 };

function drawHeroReference(ctx, centerX, footY, targetWidth, bob = 0, weapon = "sword") {
  const scale = targetWidth / 558;
  const height = 512 * scale;
  const top = footY - height + bob;
  ctx.save();
  ctx.translate(centerX - 279 * scale, top);
  ctx.scale(scale, scale);
  ctx.fillStyle = "#050405";
  ctx.fill(HERO_REFERENCE_SILHOUETTE, "evenodd");
  for (const [color, path] of HERO_REFERENCE_LAYERS) {
    ctx.fillStyle = color;
    ctx.fill(path, "evenodd");
  }

  // Remove the sword that was part of the original reference; the selected weapon is a separate layer.
  ctx.save();
  ctx.globalCompositeOperation = "destination-out";
  ctx.beginPath();
  ctx.moveTo(385, 116); ctx.lineTo(558, 116); ctx.lineTo(558, 426);
  ctx.lineTo(390, 426); ctx.lineTo(385, 398); ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Draw the selected weapon from the supplied three-weapon artwork.
  const frameX = WEAPON_FRAME_X[weapon] ?? WEAPON_FRAME_X.sword;
  if (weaponSprite.complete && weaponSprite.naturalWidth) {
    ctx.drawImage(weaponSprite, frameX, 0, 128, 180, 397, 132, 154, 235);
  }

  // Rebuild the empty gauntlet over the weapon handle so the hero visibly grips it.
  ctx.fillStyle = "#080708";
  ctx.beginPath(); ctx.ellipse(394, 366, 29, 31, -0.22, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#3c292e";
  ctx.beginPath(); ctx.ellipse(394, 366, 21, 23, -0.22, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#080708"; ctx.lineWidth = 8; ctx.stroke();
  ctx.restore();
  return { top, height };
}
// Cache-bust the artwork URLs so mobile browsers don't keep an older failed image response.
const $ = id => document.getElementById(id);
let state = null, me = null, keys = {}, lastMove = 0, lastAttack = 0;
let stickVec = { x: 0, y: 0 };
const attackEffects = [];
const explosionEffects = [];
const damageTexts = [];
let cameraFocus = null, bossAnnouncementUntil = 0, chestEffect = null, chestResetSent = false, defeatShown = false;
const terrain = Array.from({ length: 260 }, (_, i) => {
  const seed = (i * 9301 + 49297) % 233280;
  const rand = n => ((seed * (n + 17) * 16807) % 2147483647) / 2147483647;
  return { x: 18 + rand(1) * 1760, y: 18 + rand(2) * 1160, size: 2 + rand(3) * 4, turn: rand(4) * Math.PI * 2 };
});
const FOREST_TREES = [[250,220,34],[500,350,38],[1500,260,40],[1400,900,38],[300,950,42],[700,160,34],[1100,220,38],[1650,600,42],[650,1030,38],[1150,980,40],[1600,1050,36],[200,600,38],[1450,480,34],[430,730,36]].map(([x,y,r]) => ({x,y,r}));
const RUINS_PILLARS = [[220,220,27],[560,220,27],[1240,220,27],[1580,220,27],[220,980,27],[560,980,27],[1240,980,27],[1580,980,27],[350,600,27],[1450,600,27]].map(([x,y,r]) => ({x,y,r}));
const RUINS_WALLS = [[680,390,390,34],[680,780,390,34],[350,430,34,170],[1415,430,34,170],[850,170,34,120],[920,910,34,120]].map(([x,y,w,h]) => ({x,y,w,h}));
const canvas = $("arena"), ctx = canvas.getContext("2d");
const mapCanvas = $("minimap"), mapCtx = mapCanvas.getContext("2d");
const renderPositions = new Map();
let cameraState = { x: 0, y: 0, w: 0, h: 0 };
let frameDelta = 16;
function smoothEntity(kind, entity) {
  const key = kind + ":" + entity.id;
  let point = renderPositions.get(key);
  if (!point) { point = { x: entity.x, y: entity.y, moving: false }; renderPositions.set(key, point); return point; }
  const dx = entity.x - point.x, dy = entity.y - point.y;
  point.moving = Math.hypot(dx, dy) > 0.12;
  const blend = 1 - Math.pow(0.001, Math.min(40, frameDelta) / 1000);
  point.x += dx * blend; point.y += dy * blend;
  return point;
}

async function startGuestSession() {
  try {
    if (!authToken) {
      const response = await fetch("/api/guest", { method: "POST" });
      const data = await response.json();
      if (!response.ok || !data.ok) throw new Error(data.error || "게임을 시작할 수 없어요.");
      authToken = data.token;
      localStorage.setItem("starlightToken", authToken);
    }
    $("lobby").hidden = true;
    $("authPanel").hidden = true;
    $("roomActions").hidden = true;
    $("homeScreen").hidden = false;
    $("bottomNav").hidden = false;
    $("homeUsername").textContent = "모험가";
    socket.auth = { token: authToken };
    if (!socket.connected) socket.connect();
    loadPersistentInventory();
  } catch (error) {
    $("homeScreen").hidden = true;
    $("bottomNav").hidden = true;
    $("lobby").hidden = false;
    const status = $("lobbyMsg");
    if (status) status.textContent = error.message || "서버 연결에 실패했어요.";
  }
}
$("login").onclick = () => {};
$("register").onclick = () => {};
$("create").onclick = () => {};
$("join").onclick = () => {};
$("logout").onclick = () => {};
const retryGuest = $("retryGuest");
if (retryGuest) retryGuest.onclick = () => { retryGuest.disabled = true; retryGuest.textContent = "연결 중..."; startGuestSession().finally(() => { retryGuest.disabled = false; retryGuest.textContent = "다시 연결"; }); };
socket.on("connect_error", error => {
  const status = $("lobbyMsg");
  if (status) status.textContent = error.message === "DATABASE_UNAVAILABLE" ? "저장 서버에 연결할 수 없어요. 잠시 후 다시 시도해 주세요." : "서버 연결에 실패했어요. 다시 연결해 주세요.";
});
startGuestSession();

socket.on("connect", () => $("lobbyMsg").textContent = "서버 연결 완료");
socket.on("bossSpawned", point => {
  cameraFocus = { x: point.x, y: point.y, until: Date.now() + 3000 };
  bossAnnouncementUntil = Date.now() + 3000;
  $("bossAnnouncement").hidden = false;
  $("bossAnnouncement").textContent = "킹 슬라임";
  setTimeout(() => { if (Date.now() >= bossAnnouncementUntil) $("bossAnnouncement").hidden = true; }, 3100);
});
socket.on("bossDefeated", point => {
  chestEffect = { x: point.x, y: point.y, born: Date.now() };
  chestResetSent = false;
});

socket.on("staffExplosion", impact => {
  if (!impact || !Number.isFinite(impact.x) || !Number.isFinite(impact.y)) return;
  explosionEffects.push({ x: impact.x, y: impact.y, radius: impact.radius || 55, born: Date.now() });
});
socket.on("damageNumber", hit => {
  if (!hit || !Number.isFinite(hit.x) || !Number.isFinite(hit.y)) return;
  damageTexts.push({ x: hit.x, y: hit.y, damage: Number(hit.damage) || 0, born: Date.now() });
});
socket.on("connect_error", error => {
  $("lobbyMsg").textContent = error.message === "DATABASE_UNAVAILABLE" ? "저장 서버가 연결되지 않았어요. Render 데이터베이스 설정이 필요해요." : "로그인 연결 실패. 다시 로그인해 주세요.";
  if (error.message === "AUTH_REQUIRED" || error.message === "AUTH_FAILED") {
    localStorage.removeItem("starlightToken"); authToken = "";
    $("homeScreen").hidden = true; $("bottomNav").hidden = true; $("lobby").hidden = false;
    const status = $("lobbyMsg"); if (status) status.textContent = "접속 정보가 만료되어 새 접속 정보를 만들고 있어요...";
    startGuestSession();
  }
});
$("startGame").onclick = () => startRoomWithTransition($("waitingMsg"));

function result(r) {
  if (!r.ok) { $("lobbyMsg").textContent = r.error; return; }
  defeatShown = false;
  $("defeatOverlay").hidden = true;
  me = r.playerId;
  currentRoomMode = r.mode || "coop";
  if (r.player?.weapon) currentWeapon = r.player.weapon;
  $("lobby").hidden = true;
  $("homeScreen").hidden = true;
  $("modeSelect").hidden = true;
  $("mapVoteScreen").hidden = true;
  $("game").hidden = true;
  $("waitingRoom").hidden = currentRoomMode === "solo";
  $("waitingCode").textContent = r.code || "------";
  $("bottomNav").hidden = true;
  activeMainView = currentRoomMode === "solo" ? "game" : "waiting";
  if (currentRoomMode === "solo") startRoomWithTransition($("lobbyMsg"));
}

socket.on("playerDefeated", result => {
  if (!state) state = { started: true, players: [], enemies: [], map: result?.map || "forest", runElapsedSeconds: result?.elapsedSeconds || 0 };
  const local = state.players?.find(p => p.id === me);
  if (local) { local.hp = 0; local.defeated = true; }
  if (result) {
    state.map = result.map || state.map;
    state.runElapsedSeconds = result.elapsedSeconds || state.runElapsedSeconds || 0;
    if (local) {
      local.coins = result.coins ?? local.coins;
      local.weapon = result.weapon || local.weapon;
      local.ownedWeapons = result.ownedWeapons || local.ownedWeapons;
    }
  }
  showDefeatScreen();
});
socket.on("state", s => {
  const wasStarted = Boolean(state?.started);
  state = s;
  const localPlayer = s.players.find(p => p.id === me);
  if (localPlayer && (localPlayer.defeated === true || Number(localPlayer.hp) <= 0) && !defeatShown) {
    showDefeatScreen();
  }
  if (!s.started) document.body.classList.remove("in-game");
  renderHud();
  updateBossHud();
  renderRunLoadout();
  renderGameMenu();
  if (activeMainView === "lobby" || activeMainView === "waiting" || activeMainView === "mapVote" || activeMainView === "game") {
    if (s.started && !wasStarted) {
      if (!irisTransitionBusy) playStartTransition(showGameScreen);
    } else if (s.started && !irisTransitionBusy) {
      showGameScreen();
    } else if (s.mode === "solo") {
      activeMainView = "game"; $("lobby").hidden = true; $("mapVoteScreen").hidden = true; $("waitingRoom").hidden = true; $("game").hidden = true; $("bottomNav").hidden = true;
    } else if (activeMainView === "mapVote") {
      $("lobby").hidden = true; $("mapVoteScreen").hidden = false; $("waitingRoom").hidden = true; $("game").hidden = true; $("bottomNav").hidden = true;
    } else {
      activeMainView = "waiting"; $("lobby").hidden = true; $("waitingRoom").hidden = false; $("mapVoteScreen").hidden = true; $("game").hidden = true; $("bottomNav").hidden = true;
    }
  }
});

let irisTransitionBusy = false;
function showGameScreen() {
  document.body.classList.add("in-game");
  activeMainView = "game";
  $("lobby").hidden = true; $("mapVoteScreen").hidden = true; $("waitingRoom").hidden = true;
  $("game").hidden = false; $("bottomNav").hidden = true;
}
function startRoomWithTransition(errorTarget) {
  if (irisTransitionBusy) return;
  let resolveStart;
  const startPromise = new Promise(resolve => { resolveStart = resolve; });
  // Send the start request immediately; the iris closes at the same time.
  socket.emit("startRoom", response => resolveStart(response || { ok: false, error: "게임을 시작하지 못했어요." }));
  playStartTransition(async () => {
    const response = await startPromise;
    if (response.ok) showGameScreen();
    else if (errorTarget) errorTarget.textContent = response.error || "게임을 시작하지 못했어요.";
  });
}
function playStartTransition(onCovered) {
  const overlay = $("startTransition");
  if (!overlay || irisTransitionBusy) return;
  irisTransitionBusy = true;
  overlay.classList.remove("play", "closing", "opening");
  overlay.onanimationend = async event => {
    if (event.animationName === "irisClose") {
      try { if (onCovered) await onCovered(); }
      finally {
        overlay.classList.remove("closing");
        overlay.classList.add("opening");
        void overlay.offsetWidth;
      }
    } else if (event.animationName === "irisOpen") {
      overlay.classList.remove("opening");
      overlay.onanimationend = null;
      irisTransitionBusy = false;
    }
  };
  void overlay.offsetWidth;
  overlay.classList.add("closing");
}

function showDefeatScreen() {
  if (defeatShown || !state) return;
  defeatShown = true;
  const elapsed = Math.max(0, state.runElapsedSeconds || state.elapsedSeconds || 0);
  const minutes = String(Math.floor(elapsed / 60)).padStart(2, "0");
  const seconds = String(elapsed % 60).padStart(2, "0");
  const mePlayer = state.players.find(p => p.id === me);
  $("defeatTime").textContent = minutes + ":" + seconds;
  $("defeatTimeStat").textContent = minutes + ":" + seconds;
  const mapId = state.map === "ruins" ? "ruins" : "forest";
  $("defeatOverlay").dataset.map = mapId;
  $("defeatMap").textContent = mapId === "ruins" ? "고대 유적" : "숲";
  $("defeatGold").textContent = Number(mePlayer?.coins || 0).toLocaleString("ko-KR");
  const weaponNames = { sword:"닳은 검", staff:"낡은 마법 지팡이", bow:"부서진 활" };
  const ownedWeapons = Array.isArray(mePlayer?.ownedWeapons) ? mePlayer.ownedWeapons : [];
  const weapons = [...new Set(ownedWeapons)].filter(key => weaponNames[key]);
  const currentWeapon = mePlayer?.weapon && weaponNames[mePlayer.weapon] ? mePlayer.weapon : null;
  $("defeatWeapons").innerHTML = [
    '<div class="defeatWeaponGroup"><span>이번 판 사용 무기</span><b>' + (currentWeapon ? weaponNames[currentWeapon] : "정보 없음") + '</b></div>',
    '<div class="defeatWeaponGroup"><span>보유 무기</span><b>' + (weapons.length ? weapons.map(key => weaponNames[key]).join(" · ") : "없음") + '</b></div>'
  ].join("");
  closeGameMenu();
  $("defeatOverlay").hidden = false;
  $("teamHealthHud").hidden = true;
  stickVec = { x: 0, y: 0 };
  keys = {};
}
function returnToHomeAfterRun() {
  if (irisTransitionBusy) return;
  playStartTransition(() => new Promise(resolve => {
    const finish = () => {
      state = null;
      me = null;
      defeatShown = false;
      closeGameMenu();
      $("defeatOverlay").hidden = true;
      $("game").hidden = true;
      $("waitingRoom").hidden = true;
      $("mapVoteScreen").hidden = true;
      document.body.classList.remove("in-game");
      showMainView("home");
      $("lobbyMsg").textContent = "이번 플레이 결과를 저장했어요.";
      resolve();
    };
    if (!socket.connected) { finish(); return; }
    socket.emit("leaveRoom", response => {
      if (!response?.ok) {
        $("defeatConfirm").textContent = "다시 확인";
        $("defeatOverlay").hidden = false;
      } else finish();
    });
  }));
}
$("defeatConfirm").onclick = returnToHomeAfterRun;

function updateBossHud() {
  if (!state || !state.started) return;
  const boss = state.enemies.find(e => e.type === "boss");
  const remaining = Math.max(0, 60 - (state.elapsedSeconds || 0));
  $("survivalTimer").hidden = !!state.bossSpawned;
  $("survivalTimerFill").style.width = ((60 - remaining) / 60 * 100) + "%";
  $("survivalTimerText").textContent = "킹 슬라임 등장까지 " + remaining + "초";
  $("bossHealthPanel").hidden = !state.bossSpawned || !boss;
  if (boss) {
    $("bossHealthText").textContent = boss.hp + " / 50";
    $("bossHealthFill").style.width = Math.max(0, boss.hp / 50 * 100) + "%";
  }
  const mePlayer = state.players.find(p => p.id === me);
  $("myHealthText").textContent = mePlayer ? mePlayer.hp + " / " + mePlayer.maxHp : "-- / 10";
  $("myHealthFill").style.width = (mePlayer ? Math.max(0, mePlayer.hp / mePlayer.maxHp * 100) : 0) + "%";
  $("teamHealthHud").hidden = state.mode !== "coop" || defeatShown;
  $("teamHealthHud").innerHTML = state.mode === "coop" ? state.players.filter(p => p.id !== me).map(p =>
    '<div class="teamHpRow"><span>' + esc(p.name) + '</span><b>' + p.hp + '/' + p.maxHp + '</b><i><em style="width:' + Math.max(0, p.hp / p.maxHp * 100) + '%"></em></i></div>'
  ).join("") : "";
}
function renderHud() {
  if (!state) return;
  $("players").textContent = state.players.length + " / 5";
  $("waitingCount").textContent = state.players.length + " / 5";
  if ($("mapVotePlayers")) $("mapVotePlayers").textContent = "협동 모드 · " + state.players.length + " / 5명";
  if (currentRoomMode === "coop" && $("startAfterVote")) {
    $("startAfterVote").hidden = state.hostId !== me;
    $("startAfterVote").disabled = false;
    $("startAfterVote").textContent = "선택한 맵으로 게임 시작";
  }
  $("waitingPlayers").innerHTML = state.players.map(p =>
    '<div class="waitingPlayer"><span>✦ ' + esc(p.name) + '</span>' +
    (p.id === state.hostId ? '<b class="hostTag">방장</b>' : '<span>참가자</span>') + '</div>'
  ).join("");
  $("party").innerHTML = state.players.map(p =>
    '<div class="member">✦ ' + esc(p.name) + ' <b>' + p.hp + '/' + p.maxHp + ' HP</b></div>'
  ).join("");
  const p = state.players.find(x => x.id === me);
  $("coins").textContent = p?.coins || 0;
  if (p?.weapon && p.weapon !== currentWeapon) currentWeapon = p.weapon;
  $("startGame").hidden = state.started || state.hostId !== me;
  renderRunLoadout();
}

function esc(s) {
  return String(s).replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}

window.addEventListener("keydown", e => {
  keys[e.key.toLowerCase()] = true;
  if ([" ", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(e.key.toLowerCase())) e.preventDefault();
});
window.addEventListener("keyup", e => keys[e.key.toLowerCase()] = false);

const stick = $("stick"), knob = $("knob");
let dragging = false;
function stickMove(e) {
  const r = stick.getBoundingClientRect();
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  let dx = e.clientX - cx, dy = e.clientY - cy;
  const len = Math.hypot(dx, dy), max = 35;
  if (len > max) { dx = dx / len * max; dy = dy / len * max; }
  stickVec = { x: dx / max, y: dy / max };
  knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
}
stick.addEventListener("pointerdown", e => { dragging = true; stick.setPointerCapture(e.pointerId); stickMove(e); });
stick.addEventListener("pointermove", e => { if (dragging) stickMove(e); });
function release() {
  dragging = false; stickVec = { x: 0, y: 0 }; movingNow = false;
  knob.style.transform = "translate(0px,0px)";
  const player = state?.players?.find(p => p.id === me);
  const visual = player && renderPositions.get("player:" + me);
  if (visual) { visual.x = player.x; visual.y = player.y; visual.moving = false; }
}
stick.addEventListener("pointerup", release);
stick.addEventListener("pointercancel", release);

function autoAttack() {
  if (!state || !state.started || defeatShown || Date.now() - lastAttack < (weaponStats[currentWeapon]?.cooldown || 950)) return;
  const p = state.players.find(x => x.id === me);
  if (!p) return;
  const range = weaponStats[currentWeapon]?.range || 270;
  const target = state.enemies
    .filter(e => Math.hypot(e.x - p.x, e.y - p.y) <= range)
    .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
  if (target) {
    lastAttack = Date.now();
    const dx = target.x - p.x, dy = target.y - p.y;
    attackEffects.push({ x: p.x, y: p.y, tx: target.x, ty: target.y, born: Date.now(), angle: Math.atan2(dy, dx), weapon: currentWeapon });
    socket.emit("attack", { targetId: target.id });
  }
}

function loop() {
  requestAnimationFrame(loop);
  const frameNow = performance.now();
  frameDelta = Math.min(40, frameNow - (lastFrameAt || frameNow));
  lastFrameAt = frameNow;
  if (!state || !me || !state.started) return;
  const bossIntro = Date.now() < bossAnnouncementUntil || !!state.bossIntro;
  const defeated = defeatShown || (state.players.find(x => x.id === me)?.hp ?? 1) <= 0;
  const dxRaw = bossIntro || defeated ? 0 : (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0) + stickVec.x;
  const dyRaw = bossIntro || defeated ? 0 : (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0) + stickVec.y;
  let dx = dxRaw, dy = dyRaw;
  const len = Math.hypot(dx, dy);
  if (len > 1) { dx /= len; dy /= len; }
  const p = state.players.find(x => x.id === me);
  movingNow = !!(dx || dy);
  if (p && (dx || dy)) facing = dx < 0 ? -1 : dx > 0 ? 1 : facing;
  if (p && (dx || dy) && Date.now() - lastMove > 45) {
    lastMove = Date.now();
    socket.emit("move", { x: p.x + dx * 22, y: p.y + dy * 22 });
  }
  if (!bossIntro && !defeated) autoAttack();
  draw();
}

function draw() {
  const now = Date.now();
  const viewW = canvas.clientWidth || window.innerWidth;
  const viewH = canvas.clientHeight || window.innerHeight;
  ctx.clearRect(0, 0, viewW, viewH);
  if (!state) return;
  const meP = state.players.find(p => p.id === me);
  const meVisual = meP ? smoothEntity("player", meP) : null;
  const focusActive = cameraFocus && Date.now() < cameraFocus.until;
  if (!focusActive) cameraFocus = null;
  const cameraTarget = focusActive ? cameraFocus : meVisual;
  const camX = cameraTarget ? Math.max(0, Math.min(1800 - viewW, cameraTarget.x - viewW / 2)) : 0;
  const camY = cameraTarget ? Math.max(0, Math.min(1200 - viewH, cameraTarget.y - viewH / 2)) : 0;
  cameraState = { x: camX, y: camY, w: viewW, h: viewH };
  function pos(o) { return { x: o.x - camX, y: o.y - camY }; }

  // Brighter map-specific ground: natural grass in the forest, hand-laid brickwork in ruins.
  if (state.map === "ruins") {
    ctx.fillStyle = "#b9aa8d"; ctx.fillRect(0, 0, viewW, viewH);
    const brickW = 76, brickH = 38;
    const startX = -((camX % brickW) + brickW), startY = -((camY % brickH) + brickH);
    for (let row = 0, y = startY; y < viewH + brickH; row++, y += brickH) {
      const offset = row % 2 ? brickW / 2 : 0;
      for (let x = startX - offset; x < viewW + brickW; x += brickW) {
        const wx = x + camX, wy = y + camY;
        const shade = (Math.floor(wx / brickW) * 7 + row * 11) % 5;
        ctx.fillStyle = ["#c9b99a","#bfae8f","#b5a486","#d0c09f","#c2b18f"][shade];
        ctx.fillRect(x + 1, y + 1, brickW - 2, brickH - 2);
        ctx.strokeStyle = "#887b66"; ctx.lineWidth = 2;
        ctx.strokeRect(x + 1, y + 1, brickW - 2, brickH - 2);
        ctx.strokeStyle = "#e1d2b4"; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(x + 7, y + 7); ctx.lineTo(x + 22, y + 7); ctx.stroke();
      }
    }
  } else {
    ctx.fillStyle = "#83c65d"; ctx.fillRect(0, 0, viewW, viewH);
    for (let y = -24; y < viewH + 24; y += 48) for (let x = -24; x < viewW + 24; x += 48) {
      const wx = Math.floor((x + camX) / 48), wy = Math.floor((y + camY) / 48);
      const n = Math.abs((wx * 17 + wy * 31) % 9);
      ctx.fillStyle = n < 3 ? "#8dce66" : n < 6 ? "#79bd55" : "#91d06b";
      ctx.globalAlpha = .34; ctx.beginPath(); ctx.ellipse(x + 22, y + 20, 23, 18, .25, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
    }
    for (const t of terrain) {
      const q = pos(t);
      if (q.x < -8 || q.x > viewW + 8 || q.y < -8 || q.y > viewH + 8) continue;
      ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(t.turn);
      ctx.strokeStyle = "#397d35"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, 3); ctx.quadraticCurveTo(-t.size, -t.size, -t.size * 1.4, -t.size * 2); ctx.moveTo(0, 3); ctx.quadraticCurveTo(t.size, -t.size, t.size * 1.3, -t.size * 2.2); ctx.stroke();
      ctx.restore();
    }
  }

  // Large map landmarks are drawn in-world and match the server-side collision shapes.
  if (state.map === "forest") {
    for (const tree of FOREST_TREES) {
      const q = pos(tree); if (q.x < -100 || q.x > viewW + 100 || q.y < -110 || q.y > viewH + 100) continue;
      ctx.save(); ctx.translate(q.x, q.y);
      ctx.fillStyle = "#526b35"; ctx.beginPath(); ctx.ellipse(5, 20, tree.r * .95, tree.r * .48, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#80512f"; ctx.fillRect(-9, -8, 18, 43);
      ctx.fillStyle = "#a56b3d"; ctx.fillRect(-5, -8, 6, 42);
      ctx.fillStyle = "#347b39"; ctx.beginPath(); ctx.arc(0, -27, tree.r * 1.22, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#4d9847"; ctx.beginPath(); ctx.arc(-tree.r * .42, -34, tree.r * .72, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#69ad50"; ctx.beginPath(); ctx.arc(tree.r * .35, -38, tree.r * .68, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#8bcf61"; ctx.globalAlpha = .65; ctx.beginPath(); ctx.arc(-tree.r * .2, -tree.r * .78, tree.r * .3, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
      ctx.restore();
    }
  } else {
    for (const wall of RUINS_WALLS) {
      const q = pos(wall); if (q.x > viewW + wall.w || q.x + wall.w < -wall.w || q.y > viewH + wall.h || q.y + wall.h < -wall.h) continue;
      ctx.fillStyle = "#75634e"; ctx.fillRect(q.x, q.y + 9, wall.w, wall.h);
      ctx.fillStyle = "#d0bd98"; ctx.fillRect(q.x, q.y, wall.w, wall.h);
      ctx.strokeStyle = "#8f7b5c"; ctx.lineWidth = 3; ctx.strokeRect(q.x, q.y, wall.w, wall.h);
      for (let by = 0; by < wall.h; by += 18) for (let bx = 0; bx < wall.w; bx += 38) {
        ctx.strokeStyle = "#9e8968"; ctx.lineWidth = 1;
        ctx.strokeRect(q.x + bx, q.y + by, Math.min(38, wall.w - bx), Math.min(18, wall.h - by));
      }
    }
    for (const pillar of RUINS_PILLARS) {
      const q = pos(pillar); if (q.x < -70 || q.x > viewW + 70 || q.y < -70 || q.y > viewH + 70) continue;
      ctx.fillStyle = "#75634e"; ctx.beginPath(); ctx.ellipse(q.x + 7, q.y + 15, pillar.r * 1.1, pillar.r * .72, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#d0bd98"; ctx.fillRect(q.x - 19, q.y - 42, 38, 78);
      ctx.fillStyle = "#e1d0ae"; ctx.fillRect(q.x - 25, q.y - 45, 50, 12);
      ctx.fillStyle = "#a58f6d"; ctx.fillRect(q.x - 25, q.y + 29, 50, 12);
      ctx.strokeStyle = "#887456"; ctx.lineWidth = 2; ctx.strokeRect(q.x - 19, q.y - 42, 38, 78);
      ctx.strokeStyle = "#9b8769"; ctx.lineWidth = 1;
      for (let yy = -25; yy < 30; yy += 20) { ctx.beginPath(); ctx.moveTo(q.x - 18, q.y + yy); ctx.lineTo(q.x + 18, q.y + yy); ctx.stroke(); }
    }
  }

  // Cute monsters with thick, sticker-like outlines.
  for (const e of state.enemies) {
    const visual = smoothEntity("enemy", e), q = pos(visual), boss = e.type === "boss";
    const wobble = Math.sin(now / (boss ? 135 : 105) + e.x * .02) * (boss ? 4 : 2);
    const radius = boss ? 39 : 15;
    ctx.fillStyle = "#263027";
    ctx.beginPath(); ctx.ellipse(q.x, q.y + radius * .72, radius * 1.05, radius * .38, 0, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.translate(q.x, q.y + wobble);
    ctx.lineJoin = "round"; ctx.lineCap = "round";
    ctx.fillStyle = boss ? "#83df50" : e.attacking ? "#ff927d" : "#77c98b";
    ctx.strokeStyle = "#17151b"; ctx.lineWidth = boss ? 7 : 5;
    ctx.beginPath();
    ctx.moveTo(-radius, radius * .48);
    ctx.quadraticCurveTo(-radius * 1.18, -radius * .12, -radius * .72, -radius * .72);
    ctx.quadraticCurveTo(-radius * .28, -radius * 1.18, radius * .2, -radius * .96);
    ctx.quadraticCurveTo(radius * 1.08, -radius * .82, radius, radius * .12);
    ctx.quadraticCurveTo(radius * .94, radius * .82, radius * .25, radius * .9);
    ctx.lineTo(-radius * .35, radius * .9);
    ctx.quadraticCurveTo(-radius * .9, radius * .9, -radius, radius * .48);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // Bright cheek highlight and oversized friendly eyes.
    ctx.fillStyle = boss ? "#b9f28b" : "#a8e9ad";
    ctx.beginPath(); ctx.ellipse(-radius * .3, -radius * .48, radius * .3, radius * .18, -.35, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff7e9";
    ctx.beginPath(); ctx.ellipse(-radius * .3, -radius * .02, boss ? 6 : 4.5, boss ? 8 : 6, 0, 0, Math.PI * 2);
    ctx.ellipse(radius * .34, -radius * .02, boss ? 6 : 4.5, boss ? 8 : 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#30222a";
    ctx.beginPath(); ctx.arc(-radius * .27, -radius * .01, boss ? 3 : 2.4, 0, Math.PI * 2);
    ctx.arc(radius * .36, -radius * .01, boss ? 3 : 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#30222a"; ctx.lineWidth = boss ? 3 : 2;
    ctx.beginPath(); ctx.arc(radius * .04, radius * .25, radius * .16, .15, Math.PI - .15); ctx.stroke();
    if (boss) {
      ctx.fillStyle = "#f8c844"; ctx.strokeStyle = "#17151b"; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(-25, -31); ctx.lineTo(-22, -54); ctx.lineTo(-8, -42); ctx.lineTo(0, -61); ctx.lineTo(9, -42); ctx.lineTo(23, -54); ctx.lineTo(25, -29); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#fff2a8"; ctx.beginPath(); ctx.arc(0, -43, 4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    if (!boss) {
      ctx.fillStyle = "#17151b"; ctx.fillRect(q.x - 17, q.y - 25, 34, 6);
      ctx.fillStyle = "#ff718c"; ctx.fillRect(q.x - 17, q.y - 25, 34 * e.hp / e.maxHp, 6);
    }
  }

  // Attack trails and impact sparkles.
  for (let i = attackEffects.length - 1; i >= 0; i--) {
    const a = attackEffects[i], age = now - a.born;
    if (age > 280) { attackEffects.splice(i, 1); continue; }
    const from = pos(a), to = pos({ x: a.tx, y: a.ty });
    const progress = Math.min(1, age / 180);
    const x = from.x + (to.x - from.x) * progress, y = from.y + (to.y - from.y) * progress;
    ctx.save(); ctx.globalAlpha = 1 - age / 300;
    if (a.weapon === "sword") {
      ctx.translate(from.x, from.y); ctx.rotate(a.angle);
      ctx.strokeStyle = "#ffe29a"; ctx.lineWidth = 5; ctx.lineCap = "round"; ctx.shadowColor = "#ffd36f"; ctx.shadowBlur = 15;
      const sweep = Math.min(1, age / 210);
      ctx.beginPath(); ctx.arc(25, 0, 34, -1.05 + sweep * .12, 1.05 - (1 - sweep) * .12); ctx.stroke();
      ctx.strokeStyle = "#fff4cf"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(25, 0, 29, -.8 + sweep * .12, .8 - (1 - sweep) * .12); ctx.stroke();
    } else {
      ctx.strokeStyle = a.weapon === "bow" ? "#9fe7c1" : "#a9f4ff"; ctx.lineWidth = 4; ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 12;
      ctx.beginPath(); ctx.moveTo(from.x, from.y); ctx.lineTo(x, y); ctx.stroke();
      ctx.fillStyle = "#e8ffff"; ctx.beginPath(); ctx.arc(x, y, 4 + (age / 280) * 5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  // Floating damage numbers appear above the monster that was hit.
  for (let i = damageTexts.length - 1; i >= 0; i--) {
    const hit = damageTexts[i], age = now - hit.born;
    if (age > 850) { damageTexts.splice(i, 1); continue; }
    const q = pos(hit), rise = age / 850 * 22;
    ctx.save(); ctx.globalAlpha = 1 - age / 850; ctx.font = "900 17px Nunito, sans-serif"; ctx.textAlign = "center";
    ctx.lineWidth = 4; ctx.strokeStyle = "#182016"; ctx.strokeText("-" + hit.damage, q.x, q.y - 24 - rise);
    ctx.fillStyle = "#fff0a8"; ctx.fillText("-" + hit.damage, q.x, q.y - 24 - rise); ctx.restore();
  }

  // Staff impact explosions expand and fade at the hit monster.
  for (let i = explosionEffects.length - 1; i >= 0; i--) {
    const blast = explosionEffects[i], age = now - blast.born;
    if (age > 430) { explosionEffects.splice(i, 1); continue; }
    const q = pos(blast);
    const progress = age / 430;
    const radius = 10 + blast.radius * progress;
    ctx.save();
    ctx.globalAlpha = 1 - progress;
    ctx.fillStyle = "#7defff";
    ctx.shadowColor = "#54dfff";
    ctx.shadowBlur = 22;
    ctx.beginPath(); ctx.arc(q.x, q.y, radius * .42, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#d8fbff";
    ctx.lineWidth = 5 - progress * 3;
    ctx.beginPath(); ctx.arc(q.x, q.y, radius, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = "#8cecff";
    ctx.lineWidth = 2;
    for (let k = 0; k < 8; k++) {
      const angle = k * Math.PI / 4 + progress * .3;
      ctx.beginPath();
      ctx.moveTo(q.x + Math.cos(angle) * radius * .55, q.y + Math.sin(angle) * radius * .55);
      ctx.lineTo(q.x + Math.cos(angle) * radius, q.y + Math.sin(angle) * radius);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Adventurer characters with a weapon model that matches the equipped weapon.
  for (const p of state.players) {
    const isMe = p.id === me;
    const visual = isMe ? meVisual : smoothEntity("player", p);
    const q = pos(visual);
    const nearby = state.enemies.reduce((best, e) => {
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      return d < best.d ? { d, e } : best;
    }, { d: Infinity, e: null }).e;
    const angle = nearby ? Math.atan2(nearby.y - p.y, nearby.x - p.x) : 0;
    const walking = visual.moving || (isMe && movingNow);
    const phase = now / (walking ? 92 : 310) + (p.x + p.y) * .012;
    const bob = Math.sin(phase) * (walking ? 2.8 : 0.8);
    const stride = walking ? Math.sin(phase) * 3.2 : 0;
    // Slight alternating lean and vertical bounce create a readable walk cycle.
    const heroWidth = Math.min(190, Math.max(150, viewW * 0.268));
    const heldWeapon = ["sword", "staff", "bow"].includes(p.weapon) ? p.weapon : (isMe ? currentWeapon : "sword");
    ctx.save();
    ctx.translate(q.x + stride * 0.42, q.y + 61);
    ctx.rotate(walking ? Math.sin(phase) * 0.035 : 0);
    ctx.translate(-q.x, -(q.y + 61));
    const heroBounds = drawHeroReference(ctx, q.x, q.y + 61, heroWidth, bob, heldWeapon);
    ctx.restore();
    ctx.fillStyle = "#251c1c";
    ctx.fillRect(q.x - 24, heroBounds.top - 8, 48, 6);
    ctx.fillStyle = p.hp > 35 ? "#4ed46b" : "#ff5555";
    ctx.fillRect(q.x - 24, heroBounds.top - 8, 48 * Math.max(0, p.hp / p.maxHp), 6);
    ctx.fillStyle = "#fff";
    ctx.font = "bold 11px sans-serif";
    ctx.textAlign = "center";
    ctx.shadowColor = "#172016";
    ctx.shadowBlur = 4;
    ctx.fillText(p.name, q.x, heroBounds.top - 15);
    ctx.shadowBlur = 0;
  }
  // Single chest opening: ornate chest appears, opens once, fades away, then the next timer begins.
  if (chestEffect) {
    const age = now - chestEffect.born, q = pos(chestEffect);
    const fadeIn = Math.min(1, age / 220), fadeOut = age < 2100 ? 1 : Math.max(0, 1 - (age - 2100) / 350);
    ctx.save(); ctx.globalAlpha = fadeIn * fadeOut;
    if (age < 520) {
      for (let i=0;i<18;i++) {
        const a=i*Math.PI*2/18, travel=Math.min(age/330,1)*(18+(i%4)*8);
        ctx.fillStyle=i%2?"#8df16c":"#d7ff9b";
        ctx.beginPath(); ctx.arc(q.x+Math.cos(a)*travel,q.y+Math.sin(a)*travel,2.5+(i%3),0,Math.PI*2); ctx.fill();
      }
    }
    if (age >= 180 && age < 2450) {
      const open=Math.max(0,Math.min(1,(age-650)/480));
      ctx.save(); ctx.translate(q.x,q.y);
      ctx.shadowColor="#f7d36d"; ctx.shadowBlur=age>650?22:8;
      ctx.fillStyle="#42291b"; ctx.beginPath(); ctx.ellipse(0,17,31,8,0,0,Math.PI*2); ctx.fill();
      // Reinforced lower chest with beveled corners.
      const body=ctx.createLinearGradient(-25,0,25,0); body.addColorStop(0,"#71401f"); body.addColorStop(.45,"#c27a32"); body.addColorStop(1,"#653719");
      ctx.fillStyle=body; ctx.beginPath(); ctx.roundRect(-27,-4,54,31,6); ctx.fill();
      ctx.strokeStyle="#f1c66d"; ctx.lineWidth=3; ctx.stroke();
      ctx.fillStyle="#e9bd61"; ctx.fillRect(-25,3,50,4); ctx.fillRect(-25,19,50,4);
      ctx.fillStyle="#f5df9c"; ctx.fillRect(-4,1,8,22);
      ctx.fillStyle="#81501f"; ctx.beginPath(); ctx.roundRect(-6,7,12,12,3); ctx.fill();
      ctx.fillStyle="#ffe38a"; ctx.beginPath(); ctx.arc(0,12,2.5,0,Math.PI*2); ctx.fill();
      // Hinged lid rotates open once.
      ctx.save(); ctx.translate(0,-4); ctx.translate(0,0); ctx.rotate(-open*1.02);
      ctx.fillStyle="#9a5a28"; ctx.beginPath(); ctx.roundRect(-27,-15,54,16,5); ctx.fill();
      ctx.strokeStyle="#f4d27b"; ctx.lineWidth=3; ctx.stroke();
      ctx.fillStyle="#d99b45"; ctx.fillRect(-21,-12,42,4);
      ctx.restore();
      if (open>0) {
        const glow=ctx.createRadialGradient(0,-12,2,0,-12,45+open*14);
        glow.addColorStop(0,"#fff9c5"); glow.addColorStop(.35,"#ffe27b99"); glow.addColorStop(1,"#ffcf3300");
        ctx.globalAlpha*=open; ctx.fillStyle=glow; ctx.beginPath(); ctx.arc(0,-12,60,0,Math.PI*2); ctx.fill();
        ctx.globalAlpha*=.9; ctx.fillStyle="#fff3b0"; ctx.font="bold 18px sans-serif"; ctx.textAlign="center"; ctx.fillText("✦",0,-33-open*12);
      }
      ctx.restore();
    }
    ctx.restore();
    if (age >= 2450 && !chestResetSent) {
      chestResetSent = true;
      chestEffect = null;
      socket.emit("bossCycleReset");
    }
  }
  drawMinimap();
}
function drawMinimap() {
  const w = mapCanvas.width, h = mapCanvas.height;
  mapCtx.clearRect(0, 0, w, h);
  mapCtx.fillStyle = state?.map === "ruins" ? "#c5b596" : "#78b957"; mapCtx.fillRect(0, 0, w, h);
  mapCtx.strokeStyle = state?.map === "ruins" ? "#76634d" : "#386b36"; mapCtx.lineWidth = 3; mapCtx.strokeRect(1, 1, w - 2, h - 2);
  if (!state) return;
  const sx = w / 1800, sy = h / 1200;
  // 미니맵에도 충돌 지형을 표시해 이동 경로를 파악할 수 있게 한다.
  if (state.map === "ruins") {
    mapCtx.fillStyle = "#806b50";
    for (const wall of RUINS_WALLS) mapCtx.fillRect(wall.x * sx, wall.y * sy, wall.w * sx, wall.h * sy);
    for (const pillar of RUINS_PILLARS) { mapCtx.beginPath(); mapCtx.arc(pillar.x * sx, pillar.y * sy, pillar.r * sx, 0, Math.PI * 2); mapCtx.fill(); }
  } else {
    mapCtx.fillStyle = "#315d2e";
    for (const tree of FOREST_TREES) { mapCtx.beginPath(); mapCtx.arc(tree.x * sx, tree.y * sy, tree.r * sx, 0, Math.PI * 2); mapCtx.fill(); }
  }
  mapCtx.strokeStyle = "#ffffff"; mapCtx.lineWidth = 2; mapCtx.globalAlpha = .75;
  mapCtx.strokeRect(cameraState.x * sx, cameraState.y * sy, Math.min(w, cameraState.w * sx), Math.min(h, cameraState.h * sy));
  mapCtx.globalAlpha = 1;
  for (const e of state.enemies) {
    mapCtx.fillStyle = "#ff647f";
    mapCtx.beginPath(); mapCtx.arc(e.x * sx, e.y * sy, 4, 0, Math.PI * 2); mapCtx.fill();
  }
  for (const p of state.players) {
    mapCtx.fillStyle = p.id === me ? "#ffd36f" : "#80a9ff";
    mapCtx.beginPath(); mapCtx.arc(p.x * sx, p.y * sy, p.id === me ? 6 : 5, 0, Math.PI * 2); mapCtx.fill();
    if (p.id === me) { mapCtx.strokeStyle = "#fff2b5"; mapCtx.lineWidth = 2; mapCtx.beginPath(); mapCtx.arc(p.x * sx, p.y * sy, 9, 0, Math.PI * 2); mapCtx.stroke(); }
  }
}

function resizeArena() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const width = Math.max(320, window.innerWidth);
  const height = Math.max(320, window.innerHeight);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  mapCanvas.width = 300;
  mapCanvas.height = 200;
}
window.addEventListener("resize", resizeArena);
resizeArena();
loop();

function closeGameMenu() {
  $("gameMenuPanel").hidden = true;
  $("gameMenuButton").setAttribute("aria-expanded", "false");
}
function renderGameMenu() {
  if (!state) return;
  const mePlayer = state.players.find(p => p.id === me);
  const names = { sword:"닳은 검", staff:"낡은 마법 지팡이", bow:"부서진 활", "starter-armor":"헌 옷",
    "gravity-rune":"중력 룬", "vampire-rune":"흡혈 룬", "flame-rune":"화염 룬" };
  const label = key => key ? (names[key] || key) : "없음";
  const runes = Array.isArray(mePlayer?.runes) ? mePlayer.runes : [];
  $("menuEquippedItems").innerHTML =
    '<div class="menuEquipItem"><span>⚔️ 무기</span><b>' + esc(label(mePlayer?.weapon)) + '</b></div>' +
    '<div class="menuEquipItem"><span>🛡️ 갑옷</span><b>' + esc(label(mePlayer?.armor)) + '</b></div>' +
    '<div class="menuEquipItem"><span>🔮 룬</span><b>' + esc(runes.length ? runes.map(label).join(" · ") : "없음") + '</b></div>';
  $("menuPartyPlayers").innerHTML = state.players.map(p =>
    '<div class="menuPartyPlayer"><span>' + esc(p.name) + (p.id === state.hostId ? ' <small>방장</small>' : '') +
    (p.id === me ? ' <small>나</small>' : '') + '</span><b>' + p.hp + ' / ' + p.maxHp + ' HP</b></div>'
  ).join("");
}
$("gameMenuButton").onclick = () => {
  if (defeatShown) return;
  const panel = $("gameMenuPanel");
  panel.hidden = !panel.hidden;
  $("gameMenuButton").setAttribute("aria-expanded", String(!panel.hidden));
  if (!panel.hidden) renderGameMenu();
};
$("gameMenuClose").onclick = closeGameMenu;
$("menuLeaveGame").onclick = () => {
  // Leaving voluntarily should show the same run summary as a defeat.
  showDefeatScreen();
};

$("leaveGame").onclick = returnToHomeAfterRun;

let activeMainView = "lobby";
let currentRoomMode = "coop";
function renderAccountSettings() {
  const accountId = $("homeUsername").textContent && $("homeUsername").textContent !== "저장된 계정" ? $("homeUsername").textContent : "계정 정보를 불러오는 중...";
  $("settingsDetail").innerHTML = '<div class="accountSettings"><h3>계정 정보</h3><div class="accountBadge">🧭 모험가 계정</div><p>계정 아이디</p><strong class="accountIdValue">' + esc(accountId) + '</strong><button id="settingsLogout" class="secondaryButton">로그아웃</button></div>' +
    '<section class="howToPlay"><h3>플레이 방법</h3>' +
    '<div class="howToGroup"><b>1. 게임 시작</b><p>홈에서 모험 시작을 누르고 싱글 플레이 또는 협동 모드를 선택해. 협동 모드는 방 코드를 친구에게 공유해 최대 5명이 함께할 수 있어.</p></div>' +
    '<div class="howToGroup"><b>2. 맵 선택</b><p>플레이할 맵을 선택하고 투표해. 싱글 플레이는 선택한 맵으로 바로 시작하고, 협동 모드는 방장이 시작 버튼을 눌러 출발해.</p></div>' +
    '<div class="howToGroup"><b>3. 이동과 전투</b><p>PC에서는 WASD 또는 방향키, 모바일에서는 화면의 조이스틱으로 이동해. 공격은 자동으로 진행되며 사거리 안의 가까운 몬스터를 공격해.</p></div>' +
    '<div class="howToGroup"><b>4. 장비와 룬</b><p>아래 장비 메뉴에서 무기와 갑옷, 룬을 확인하고 장착할 수 있어. 아이템을 선택하면 능력치와 효과 설명을 볼 수 있어.</p></div>' +
    '<div class="howToGroup"><b>5. 도감과 친구</b><p>도감에서 몬스터·장비·룬 정보를 확인해. 친구 메뉴에서는 친구 검색과 요청, 장비 거래를 할 수 있어.</p></div>' +
    '<div class="howToGroup"><b>6. 게임 나가기</b><p>플레이 중 저장 후 나가기를 누르면 진행 상황을 저장하고 홈으로 돌아가.</p></div></section>';
  const logout = $("settingsLogout"); if (logout) logout.onclick = () => $("logout").click();
}
let inventoryCategory = "weapon";
let inventoryItems = { weapon: [], armor: [], rune: [] };
let equippedItems = { weapon: "staff", armor: null, rune1: null, rune2: null };
const itemNames = {
  sword:"닳은 검", staff:"낡은 마법 지팡이", bow:"부서진 활",
  "starter-armor":"헌 옷",
  "gravity-rune":"중력 룬", "vampire-rune":"흡혈 룬", "flame-rune":"화염 룬"
};
async function loadPersistentInventory() {
  if (!authToken) return;
  try {
    const headers = { Authorization: "Bearer " + authToken };
    const [inventoryResponse, profileResponse] = await Promise.all([
      fetch("/api/inventory", { headers }), fetch("/api/me", { headers })
    ]);
    const inventoryData = await inventoryResponse.json();
    const profileData = await profileResponse.json();
    if (!inventoryResponse.ok || !inventoryData.ok) throw new Error(inventoryData.error || "인벤토리 조회 실패");
    inventoryItems = { weapon: [], armor: [], rune: [] };
    for (const row of inventoryData.items || []) {
      const key = row.item_key;
      const type = row.item_type;
      if (!inventoryItems[type]) continue;
      inventoryItems[type].push({
        id: String(row.id), key, type, name: itemNames[key] || key,
        detail: row.rarity || "common", rarity: row.rarity,
        itemData: row.item_data || {}
      });
    }
    if (profileData.ok) { $("homeUsername").textContent = profileData.username || $("homeUsername").textContent; $("signedName").textContent = profileData.username || $("signedName").textContent; }
    if (profileData.ok && profileData.progress) {
      $("homeCoins").textContent = profileData.progress.coins || 0;
      equippedItems.weapon = profileData.progress.equipped_weapon || "staff";
      equippedItems.armor = profileData.progress.equipped_armor || null;
      const runes = Array.isArray(profileData.progress.equipped_runes) ? profileData.progress.equipped_runes : [];
      equippedItems.rune1 = runes[0] || null;
      equippedItems.rune2 = runes[1] || null;
          }
    renderInventory();
    renderRunLoadout();
  } catch (error) {
    console.warn("Persistent inventory load failed:", error.message);
  }
}
function hideMainScreens() {
  ["lobby","homeScreen","modeSelect","mapVoteScreen","waitingRoom","game","equipmentScreen","codexScreen","menuScreen","settingsScreen"].forEach(id => $(id).hidden = true);
}
function showMainView(view) {
  activeMainView = view; hideMainScreens();
  $("bottomNav").hidden = !["home", "equipment", "codex", "menu", "settings"].includes(view);
  if (view === "home") $("homeScreen").hidden = false;
  else if (view === "equipment") { $("equipmentScreen").hidden = false; loadPersistentInventory(); }
  else if (view === "codex") { $("codexScreen").hidden = false; loadPersistentInventory().then(renderCodex); renderCodex(); }
  else if (view === "menu") $("menuScreen").hidden = false;
  else if (view === "settings") { $("settingsScreen").hidden = false; renderAccountSettings(); }
  else if (view === "game" && state?.started) { $("game").hidden = false; $("bottomNav").hidden = true; }
  else if (view === "waiting" && state && !state.started) $("waitingRoom").hidden = false;
  else $("lobby").hidden = false;
}
function renderRunLoadout() {
  const names = { sword:"닳은 검", staff:"낡은 마법 지팡이", bow:"부서진 활", "starter-armor":"헌 옷",
    "gravity-rune":"중력 룬", "vampire-rune":"흡혈 룬", "flame-rune":"화염 룬" };
  const label = key => key ? (names[key] || key) : "없음";
  const activePlayer = state?.players.find(p => p.id === me);
  const weapon = activePlayer?.weapon || equippedItems.weapon || currentWeapon;
  if ($("runWeapon")) $("runWeapon").textContent = "무기 · " + label(weapon);
  if ($("runArmor")) $("runArmor").textContent = "갑옷 · " + label(equippedItems.armor);
  const runes = [equippedItems.rune1, equippedItems.rune2].filter(Boolean).map(label);
  if ($("runRunes")) $("runRunes").textContent = "룬 · " + (runes.length ? runes.join(" / ") : "없음");
}

let activeCodex = "monsters";
const codexEntries = {
  monsters: [
    {key:"slime",icon:"🟢",name:"슬라임",rarity:"일반 몬스터",detail:"숲에서 만나는 기본 몬스터. 플레이어를 따라오며 가까워지면 공격해.",stats:"체력 2 · 공격력 4"}
  ],
  equipment: [
    {key:"sword",icon:"⚔️",name:"검",rarity:"기본 장비",detail:"가까운 적을 빠르게 베는 근접 무기.",stats:"공격력 2 · 사거리 105"},
    {key:"staff",icon:"🪄",name:"마법 지팡이",rarity:"기본 장비",detail:"중거리에서 공격하며 적중 지점 주변에 폭발 피해를 줘.",stats:"공격력 1 · 사거리 310 · 폭발 범위 105"},
    {key:"bow",icon:"🏹",name:"활",rarity:"기본 장비",detail:"먼 거리의 적을 공격하는 원거리 무기.",stats:"공격력 1 · 사거리 500"},
    {key:"starter-armor",icon:"🛡️",name:"헌 옷",rarity:"기본 갑옷",detail:"낡았지만 몸을 보호해 주는 기본 갑옷.",stats:"방어력 1 · 몬스터 피해 1 감소"}
  ],
  runes: [
    {key:"gravity-rune",icon:"🌀",name:"중력 룬",rarity:"고급 룬",detail:"중력의 힘을 담은 룬. 몬스터를 끌어당기는 기능은 추후 구현 예정.",stats:"효과 준비 중"},
    {key:"vampire-rune",icon:"🩸",name:"흡혈 룬",rarity:"고급 룬",detail:"생명력을 다루는 룬. 체력 회복 기능은 추후 구현 예정.",stats:"효과 준비 중"},
    {key:"flame-rune",icon:"🔥",name:"화염 룬",rarity:"고급 룬",detail:"불꽃의 힘을 담은 룬. 추가 피해 기능은 추후 구현 예정.",stats:"효과 준비 중"}
  ]
};
function renderCodex() {
  document.querySelectorAll(".codexTab").forEach(button=>button.classList.toggle("active",button.dataset.codex===activeCodex));
  const ownedKeys = new Set(Object.values(inventoryItems).flat().map(item=>item.key));
  const entries = codexEntries[activeCodex] || [];
  $("codexList").innerHTML = entries.map(entry => {
    const owned = activeCodex === "monsters" ? Boolean(state?.enemies?.length || state?.started) : ownedKeys.has(entry.key);
    return '<article class="codexEntry'+(owned?'':' undiscovered')+'"><div class="codexIcon">'+(owned?entry.icon:'❔')+'</div><div class="codexEntryInfo"><b>'+(owned?esc(entry.name):'미발견')+'</b><small>'+esc(owned?entry.rarity:'아직 발견하지 못했어')+'</small><p>'+esc(owned?entry.detail:'모험을 진행하며 정보를 모아 보자.')+'</p><strong>'+esc(owned?entry.stats:'정보 미등록')+'</strong></div></article>';
  }).join("");
}
document.querySelectorAll(".codexTab").forEach(button=>button.addEventListener("click",()=>{activeCodex=button.dataset.codex;renderCodex();}));
let selectedInventoryItemId = null;
let selectedEquipSlot = "weapon";
const itemDetails = {
  sword:{stats:"공격력 2 · 사거리 105 · 공격 간격 0.65초",skill:"근접 강타: 가까운 적 하나를 공격해."},
  staff:{stats:"공격력 1 · 사거리 310 · 공격 간격 0.95초 · 폭발 범위 105",skill:"마력 폭발: 적중 지점 주변의 몬스터도 공격해."},
  bow:{stats:"공격력 1 · 사거리 500 · 공격 간격 0.8초",skill:"정밀 사격: 먼 거리의 적을 공격해."},
  "starter-armor":{stats:"방어력 1 · 몬스터 피해 1 감소",skill:"헌 옷을 장착하면 몬스터의 기본 공격 피해가 4에서 3으로 감소해."},
  "gravity-rune":{stats:"중력 룬 · 희귀도 고급",skill:"중력 효과는 설명용이며 실제 몬스터 끌어당김은 아직 구현 전이야."},
  "vampire-rune":{stats:"흡혈 룬 · 희귀도 고급",skill:"흡혈 효과는 설명용이며 실제 체력 회복은 아직 구현 전이야."},
  "flame-rune":{stats:"화염 룬 · 희귀도 고급",skill:"화염 효과는 설명용이며 실제 추가 피해는 아직 구현 전이야."}
};
function getInventoryItem(id){return Object.values(inventoryItems).flat().find(item=>item.id===String(id));}
function renderItemDetail(){
  const item=getInventoryItem(selectedInventoryItemId), panel=$("itemDetail");
  if(!item){panel.hidden=true; $("equipSelected").disabled=true;return;}
  panel.hidden=false;
  const info=itemDetails[item.key]||{stats:"희귀도: "+(item.rarity||"일반"),skill:item.itemData?.skill||"등록된 스킬 설명이 없어."};
  panel.querySelector("b").textContent=item.name+" · "+(item.rarity||"일반");
  panel.querySelector("p").textContent=info.stats+"\\n"+info.skill;
  $("equipSelected").disabled=false;
}
function renderInventory() {
  if ($("equipmentAttack")) $("equipmentAttack").textContent = ({sword:2,staff:1,bow:1}[equippedItems.weapon] || 1);
  if ($("equipmentHp")) $("equipmentHp").textContent = "100";
  if ($("equipmentDefense")) $("equipmentDefense").textContent = equippedItems.armor ? "1" : "0";
  $("inventoryCategory").textContent=inventoryCategory==="weapon"?"장비":inventoryCategory==="armor"?"갑옷":"룬";
  document.querySelectorAll(".inventoryTab").forEach(b=>b.classList.toggle("active",b.dataset.category===inventoryCategory));
  const rarityClass = value => ({common:"common",uncommon:"uncommon",rare:"rare",epic:"epic",legendary:"legendary",mythic:"mythic"}[String(value||"common").toLowerCase()]||"common");
  $("inventoryList").innerHTML=inventoryItems[inventoryCategory].map(item=>
    '<button type="button" class="inventoryItem rarity-'+rarityClass(item.rarity)+(item.type==="rune"?' rune-item':' common-item')+(item.id===selectedInventoryItemId?' selected':'')+'" data-item="'+item.id+'"><b>'+esc(item.name)+'</b><small>'+esc(item.detail)+'</small></button>'
  ).join("");
  const labels={weapon:"equippedWeapon",armor:"equippedArmor",rune1:"equippedRune1",rune2:"equippedRune2"};
  for(const [slot,id] of Object.entries(labels)){
    const item=Object.values(inventoryItems).flat().find(x=>x.key===equippedItems[slot]||x.id===equippedItems[slot]);
    $(id).textContent=item?.name||"비어 있음";
  }
  document.querySelectorAll(".equipSlot").forEach(b=>b.classList.toggle("selectedSlot",b.dataset.slot===selectedEquipSlot));
  renderItemDetail();renderRunLoadout();
}
function setInventoryCategory(category){inventoryCategory=category;selectedInventoryItemId=null;renderInventory();}
async function equipSelectedItem(){
  const item=getInventoryItem(selectedInventoryItemId);if(!item)return;
  const slot=item.type==="weapon"?"weapon":item.type==="armor"?"armor":selectedEquipSlot.startsWith("rune")?selectedEquipSlot:(!equippedItems.rune1?"rune1":"rune2");
  if((slot==="weapon"&&item.type!=="weapon")||(slot==="armor"&&item.type!=="armor")||(slot.startsWith("rune")&&item.type!=="rune"))return;
  $("equipSelected").disabled=true;
  try{
    const response=await fetch("/api/equip",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+authToken},body:JSON.stringify({slot,itemId:Number(item.id)})});
    const data=await response.json();
    if(!response.ok||!data.ok){$("itemDetail").querySelector("p").textContent=data.error||"장착에 실패했어요.";return;}
    if(slot==="weapon")equippedItems.weapon=item.key;else if(slot==="armor")equippedItems.armor=item.key;else equippedItems[slot]=item.key;
    renderInventory();$("itemDetail").querySelector("p").textContent="장착 완료! "+item.name+" 장착했어.";
  }catch(error){$("itemDetail").querySelector("p").textContent="서버에 연결할 수 없어요.";}
  finally{$("equipSelected").disabled=false;}
}
$("navEquipment").onclick=()=>showMainView("equipment");
$("navCodex").onclick=()=>showMainView("codex");
$("navPlay").onclick=()=>showMainView("home");
$("navFriends").onclick=()=>{showMainView("menu");$("menuScreen").querySelector(".screenTop h2").textContent="친구";renderFriendsPanel();};
$("homeStart").onclick=()=>{ $("modeSelect").hidden=false; $("homeScreen").hidden=false; };
$("soloMode").onclick=()=>socket.emit("createRoom",{mode:"solo",map:selectedMap},result);
$("coopMode").onclick=()=>socket.emit("createRoom",{mode:"coop",map:selectedMap},result);
$("modeCancel").onclick=()=>{ $("modeSelect").hidden=true; $("homeScreen").hidden=false; };
$("joinFromMode").onclick=()=>socket.emit("joinRoom",{code:$("modeRoomCode").value},result);
$("voteMapBtn").onclick=()=>{};
$("startAfterVote").onclick=()=>startRoomWithTransition($("mapVoteMsg"));
$("copyMapRoomCode").onclick=async()=>{
  const code=$("mapVoteRoomCode").textContent;
  try{await navigator.clipboard.writeText(code);$("mapVoteMsg").textContent="방 코드를 복사했어. 친구에게 보내 줘.";}
  catch(_){$("mapVoteMsg").textContent="방 코드 "+code+" 를 친구에게 알려 줘.";}
};
$("joinFromVote").onclick=()=>socket.emit("joinRoom",{code:$("voteRoomCode").value},result);
let selectedMap="forest";
const homeMaps=[{id:"forest",name:"잊혀진 숲",desc:"나무가 우거진 생존 지역"},{id:"ruins",name:"고대 폐허",desc:"오래된 석조 유적 지역"}];
function renderHomeMap(){const m=homeMaps.find(x=>x.id===selectedMap)||homeMaps[0];selectedMap=m.id;$("homeMapName").textContent=m.name;$("homeMapDesc").textContent=m.desc;document.body.classList.toggle("map-ruins",m.id==="ruins");document.body.classList.toggle("map-forest",m.id==="forest");["homeScreen","modeSelect"].forEach(id=>{ $(id).classList.toggle("map-ruins",m.id==="ruins");$(id).classList.toggle("map-forest",m.id==="forest");});}
$("homeMapPrev").onclick=()=>{selectedMap=homeMaps[(homeMaps.findIndex(x=>x.id===selectedMap)+homeMaps.length-1)%homeMaps.length].id;renderHomeMap();};
$("homeMapNext").onclick=()=>{selectedMap=homeMaps[(homeMaps.findIndex(x=>x.id===selectedMap)+1)%homeMaps.length].id;renderHomeMap();};
renderHomeMap();
$("homeSettingsCard").onclick=()=>showMainView("settings");
document.querySelectorAll(".inventoryTab").forEach(b=>b.addEventListener("click",()=>setInventoryCategory(b.dataset.category)));
$("inventoryList").addEventListener("click",e=>{const b=e.target.closest("[data-item]");if(!b)return;selectedInventoryItemId=b.dataset.item;renderInventory();});
document.querySelectorAll(".equipSlot").forEach(b=>b.addEventListener("click",()=>{selectedEquipSlot=b.dataset.slot;renderInventory();}));
$("equipSelected").addEventListener("click",equipSelectedItem);


const oldStateHandler = null;


async function api(path,options={}){
  const response=await fetch(path,{...options,headers:{...(options.headers||{}),Authorization:"Bearer "+authToken,"Content-Type":"application/json"}});
  const data=await response.json();if(!response.ok||!data.ok)throw new Error(data.error||"요청 실패");return data;
}
async function renderFriendsPanel(showTrades=false){
  $("menuDetail").innerHTML='<div class="friendPanel"><h3>친구</h3><div class="friendSearch"><input id="friendSearchInput" placeholder="친구 아이디 검색"><button id="friendSearchBtn">검색</button></div><div id="friendSearchResults"></div><h4>받은 친구 요청</h4><div id="friendRequests">불러오는 중...</div><h4>내 친구</h4><div id="friendList">불러오는 중...</div><h4>장비 거래 요청</h4><div id="tradeRequests">불러오는 중...</div><p id="friendMsg" class="message"></p></div>';
  await refreshFriends();
  if(showTrades) $("tradeRequests").scrollIntoView({block:"nearest"});
}
async function refreshFriends(){
  try{
    const [f,t]=await Promise.all([api("/api/friends"),api("/api/trades")]);
    $("friendRequests").innerHTML=f.requests.length?f.requests.map(x=>'<div class="friendRow"><b>'+esc(x.username)+'</b><span><button data-friend-answer="accept" data-request="'+x.id+'">수락</button><button data-friend-answer="reject" data-request="'+x.id+'">거절</button></span></div>').join(""):"받은 요청이 없어.";
    $("friendList").innerHTML=f.friends.length?f.friends.map(x=>'<div class="friendRow"><b>'+esc(x.username)+'</b><span class="'+(x.online?"isOnline":"isOffline")+'">'+(x.online?"온라인":"오프라인")+'</span><button data-trade-friend="'+esc(x.username)+'">장비 거래</button></div>').join(""):"아직 친구가 없어.";
    const meName=$("homeUsername").textContent;
    $("tradeRequests").innerHTML=t.trades.length?t.trades.map(x=>'<div class="friendRow"><span>'+esc(x.sender)+' → '+esc(x.receiver)+' · '+esc(itemNames[x.item_key]||x.item_key)+' ('+esc(x.rarity)+')</span>'+(x.receiver===meName?'<span><button data-trade-answer="accept" data-trade="'+x.id+'">받기</button><button data-trade-answer="reject" data-trade="'+x.id+'">거절</button></span>':'<small>응답 대기 중</small>')+'</div>').join(""):"대기 중인 거래가 없어.";
  }catch(e){$("friendMsg").textContent=e.message;}
}
$("menuDetail").addEventListener("click",async e=>{
  const search=e.target.closest("#friendSearchBtn");
  if(search){
    const q=$("friendSearchInput").value.trim();if(q.length<3){$("friendMsg").textContent="아이디를 3자 이상 입력해 줘.";return;}
    try{const d=await api("/api/friends/search?q="+encodeURIComponent(q));$("friendSearchResults").innerHTML=d.users.length?d.users.map(u=>'<div class="friendRow"><b>'+esc(u.username)+'</b><span class="'+(u.online?"isOnline":"isOffline")+'">'+(u.online?"온라인":"오프라인")+'</span><button data-send-friend="'+esc(u.username)+'">친구 요청</button></div>').join(""):"검색 결과가 없어.";}catch(err){$("friendMsg").textContent=err.message;}return;
  }
  const send=e.target.closest("[data-send-friend]");
  if(send){try{await api("/api/friends/request",{method:"POST",body:JSON.stringify({username:send.dataset.sendFriend})});$("friendMsg").textContent="친구 요청을 보냈어.";await refreshFriends();}catch(err){$("friendMsg").textContent=err.message;}return;}
  const answer=e.target.closest("[data-friend-answer]");
  if(answer){try{await api("/api/friends/respond",{method:"POST",body:JSON.stringify({requestId:Number(answer.dataset.request),action:answer.dataset.friendAnswer})});await refreshFriends();}catch(err){$("friendMsg").textContent=err.message;}return;}
  const tradeFriend=e.target.closest("[data-trade-friend]");
  if(tradeFriend){
    await loadPersistentInventory();const all=Object.values(inventoryItems).flat();
    if(!all.length){$("friendMsg").textContent="거래할 장비가 없어.";return;}
    $("friendMsg").innerHTML='<label>보낼 장비 <select id="tradeItemSelect">'+all.map(x=>'<option value="'+x.id+'">'+esc(x.name)+' · '+esc(x.rarity)+'</option>').join("")+'</select></label><button id="sendTradeBtn" data-trade-target="'+esc(tradeFriend.dataset.tradeFriend)+'">거래 요청 보내기</button>';return;
  }
  const sendTrade=e.target.closest("#sendTradeBtn");
  if(sendTrade){try{await api("/api/trades",{method:"POST",body:JSON.stringify({username:sendTrade.dataset.tradeTarget,itemId:Number($("tradeItemSelect").value)})});$("friendMsg").textContent="장비 거래 요청을 보냈어.";await refreshFriends();}catch(err){$("friendMsg").textContent=err.message;}return;}
  const tradeAnswer=e.target.closest("[data-trade-answer]");
  if(tradeAnswer){try{await api("/api/trades/respond",{method:"POST",body:JSON.stringify({tradeId:Number(tradeAnswer.dataset.trade),action:tradeAnswer.dataset.tradeAnswer})});$("friendMsg").textContent=tradeAnswer.dataset.tradeAnswer==="accept"?"장비를 받았어.":"거래를 거절했어.";await loadPersistentInventory();await refreshFriends();}catch(err){$("friendMsg").textContent=err.message;}return;}
});
