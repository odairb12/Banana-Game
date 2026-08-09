export const SVG_ASSETS: Record<string, string[]> = {

  // ============================================================
  // BANANA / PLAYER
  // viewBox compartilhado: 0 0 160 200
  // ============================================================

  banana: [

    // IDLE
    `<svg xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 160 200"
      preserveAspectRatio="xMidYMid meet">
      <g stroke-linecap="round" stroke-linejoin="round">

        <!-- legs -->
        <path d="M66 158 Q59 174 54 186"
          fill="none" stroke="#713f12" stroke-width="7"/>
        <path d="M91 158 Q98 174 104 186"
          fill="none" stroke="#713f12" stroke-width="7"/>

        <!-- shoes -->
        <path d="M53 184 Q42 185 39 191 Q48 196 59 190"
          fill="#5b2d0c" stroke="#351507" stroke-width="3"/>
        <path d="M104 184 Q115 185 119 191 Q109 196 99 190"
          fill="#5b2d0c" stroke="#351507" stroke-width="3"/>

        <!-- arms -->
        <path d="M52 89 Q34 97 30 112"
          fill="none" stroke="#f5a915" stroke-width="9"/>
        <path d="M104 89 Q122 96 127 108"
          fill="none" stroke="#f5a915" stroke-width="9"/>

        <!-- hands -->
        <circle cx="28" cy="115" r="7"
          fill="#f6b51b" stroke="#713f12" stroke-width="3"/>
        <circle cx="129" cy="111" r="7"
          fill="#f6b51b" stroke="#713f12" stroke-width="3"/>

        <!-- banana body -->
        <path d="
          M66 28
          Q88 26 101 45
          Q115 66 111 96
          Q107 131 88 155
          Q74 171 59 160
          Q45 150 49 128
          Q55 98 58 72
          Q60 48 66 28 Z"
          fill="#facc15"
          stroke="#713f12"
          stroke-width="5"/>

        <!-- banana tip -->
        <path d="M67 29 Q65 18 72 13 Q82 17 81 29"
          fill="#8b5a16" stroke="#4b2b0a" stroke-width="4"/>

        <!-- highlight -->
        <path d="M68 44 Q58 84 63 126"
          fill="none" stroke="#fde047"
          stroke-width="7" opacity=".8"/>

        <!-- eyes -->
        <ellipse cx="76" cy="65" rx="7" ry="9"
          fill="#fff" stroke="#713f12" stroke-width="2"/>
        <ellipse cx="96" cy="64" rx="7" ry="9"
          fill="#fff" stroke="#713f12" stroke-width="2"/>
        <circle cx="79" cy="66" r="3.5" fill="#1c1917"/>
        <circle cx="99" cy="65" r="3.5" fill="#1c1917"/>

        <!-- eyebrows -->
        <path d="M69 53 Q76 49 82 52"
          fill="none" stroke="#713f12" stroke-width="3"/>
        <path d="M90 51 Q98 48 104 52"
          fill="none" stroke="#713f12" stroke-width="3"/>

        <!-- smile -->
        <path d="M76 82 Q87 93 99 81"
          fill="#7f1d1d" stroke="#713f12" stroke-width="3"/>
        <path d="M82 86 Q88 90 94 85"
          fill="#fb7185" stroke="none"/>

      </g>
    </svg>`,

    // RUN 1
    `<svg xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 160 200"
      preserveAspectRatio="xMidYMid meet">
      <g stroke-linecap="round" stroke-linejoin="round">

        <!-- rear arm -->
        <path d="M58 89 Q39 82 26 68"
          fill="none" stroke="#f5a915" stroke-width="9"/>
        <circle cx="23" cy="65" r="7"
          fill="#f6b51b" stroke="#713f12" stroke-width="3"/>

        <!-- legs running -->
        <path d="M68 151 Q55 164 39 175"
          fill="none" stroke="#713f12" stroke-width="8"/>
        <path d="M90 151 Q105 160 121 171"
          fill="none" stroke="#713f12" stroke-width="8"/>

        <path d="M40 172 Q27 172 23 179 Q35 184 46 178"
          fill="#5b2d0c" stroke="#351507" stroke-width="3"/>
        <path d="M120 168 Q132 168 138 174 Q128 181 116 176"
          fill="#5b2d0c" stroke="#351507" stroke-width="3"/>

        <!-- body -->
        <path d="
          M67 27
          Q89 25 102 45
          Q115 66 111 95
          Q106 129 89 153
          Q75 168 60 158
          Q46 148 50 126
          Q55 99 58 71
          Q60 47 67 27 Z"
          fill="#facc15" stroke="#713f12" stroke-width="5"/>

        <path d="M68 28 Q66 17 73 12 Q82 16 81 28"
          fill="#8b5a16" stroke="#4b2b0a" stroke-width="4"/>

        <!-- forward arm -->
        <path d="M101 91 Q120 80 135 70"
          fill="none" stroke="#f5a915" stroke-width="9"/>
        <circle cx="139" cy="67" r="7"
          fill="#f6b51b" stroke="#713f12" stroke-width="3"/>

        <!-- face -->
        <ellipse cx="77" cy="63" rx="7" ry="9"
          fill="#fff" stroke="#713f12" stroke-width="2"/>
        <ellipse cx="97" cy="62" rx="7" ry="9"
          fill="#fff" stroke="#713f12" stroke-width="2"/>
        <circle cx="80" cy="64" r="3.5" fill="#111"/>
        <circle cx="100" cy="63" r="3.5" fill="#111"/>

        <path d="M77 82 Q88 91 99 80"
          fill="#7f1d1d" stroke="#713f12" stroke-width="3"/>

      </g>
    </svg>`,

    // RUN 2
    `<svg xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 160 200"
      preserveAspectRatio="xMidYMid meet">
      <g stroke-linecap="round" stroke-linejoin="round">

        <path d="M60 91 Q42 105 30 117"
          fill="none" stroke="#f5a915" stroke-width="9"/>
        <circle cx="27" cy="120" r="7"
          fill="#f6b51b" stroke="#713f12" stroke-width="3"/>

        <path d="M69 151 Q83 168 96 182"
          fill="none" stroke="#713f12" stroke-width="8"/>
        <path d="M89 151 Q74 166 59 177"
          fill="none" stroke="#713f12" stroke-width="8"/>

        <path d="M96 179 Q108 181 113 188 Q102 193 91 187"
          fill="#5b2d0c" stroke="#351507" stroke-width="3"/>
        <path d="M59 174 Q46 175 41 182 Q52 187 64 181"
          fill="#5b2d0c" stroke="#351507" stroke-width="3"/>

        <path d="
          M67 27 Q89 25 102 45
          Q115 66 111 95
          Q106 129 89 153
          Q75 168 60 158
          Q46 148 50 126
          Q55 99 58 71 Q60 47 67 27 Z"
          fill="#facc15" stroke="#713f12" stroke-width="5"/>

        <path d="M68 28 Q66 17 73 12 Q82 16 81 28"
          fill="#8b5a16" stroke="#4b2b0a" stroke-width="4"/>

        <path d="M102 91 Q118 105 130 115"
          fill="none" stroke="#f5a915" stroke-width="9"/>
        <circle cx="133" cy="118" r="7"
          fill="#f6b51b" stroke="#713f12" stroke-width="3"/>

        <ellipse cx="77" cy="63" rx="7" ry="9"
          fill="#fff" stroke="#713f12" stroke-width="2"/>
        <ellipse cx="97" cy="62" rx="7" ry="9"
          fill="#fff" stroke="#713f12" stroke-width="2"/>
        <circle cx="80" cy="64" r="3.5" fill="#111"/>
        <circle cx="100" cy="63" r="3.5" fill="#111"/>

        <path d="M77 82 Q88 92 99 80"
          fill="#7f1d1d" stroke="#713f12" stroke-width="3"/>

      </g>
    </svg>`,

    // JUMP
    `<svg xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 160 200"
      preserveAspectRatio="xMidYMid meet">
      <g stroke-linecap="round" stroke-linejoin="round">

        <path d="M58 88 Q39 76 30 58"
          fill="none" stroke="#f5a915" stroke-width="9"/>
        <circle cx="28" cy="54" r="7"
          fill="#f6b51b" stroke="#713f12" stroke-width="3"/>

        <path d="M103 87 Q124 73 134 55"
          fill="none" stroke="#f5a915" stroke-width="9"/>
        <circle cx="137" cy="51" r="7"
          fill="#f6b51b" stroke="#713f12" stroke-width="3"/>

        <path d="M67 151 Q54 165 46 178"
          fill="none" stroke="#713f12" stroke-width="8"/>
        <path d="M90 151 Q104 165 113 178"
          fill="none" stroke="#713f12" stroke-width="8"/>

        <path d="
          M67 27 Q89 25 102 45
          Q115 66 111 95
          Q106 129 89 153
          Q75 168 60 158
          Q46 148 50 126
          Q55 99 58 71 Q60 47 67 27 Z"
          fill="#facc15" stroke="#713f12" stroke-width="5"/>

        <path d="M68 28 Q66 17 73 12 Q82 16 81 28"
          fill="#8b5a16" stroke="#4b2b0a" stroke-width="4"/>

        <ellipse cx="77" cy="63" rx="7" ry="9"
          fill="#fff" stroke="#713f12" stroke-width="2"/>
        <ellipse cx="97" cy="62" rx="7" ry="9"
          fill="#fff" stroke="#713f12" stroke-width="2"/>
        <circle cx="80" cy="64" r="3.5" fill="#111"/>
        <circle cx="100" cy="63" r="3.5" fill="#111"/>

        <ellipse cx="88" cy="84" rx="8" ry="10"
          fill="#7f1d1d" stroke="#713f12" stroke-width="3"/>

      </g>
    </svg>`,

    // FALL
    `<svg xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 160 200"
      preserveAspectRatio="xMidYMid meet">
      <g stroke-linecap="round" stroke-linejoin="round">

        <path d="M58 91 Q35 95 22 88"
          fill="none" stroke="#f5a915" stroke-width="9"/>
        <circle cx="18" cy="86" r="7"
          fill="#f6b51b" stroke="#713f12" stroke-width="3"/>

        <path d="M102 91 Q125 96 140 87"
          fill="none" stroke="#f5a915" stroke-width="9"/>
        <circle cx="144" cy="85" r="7"
          fill="#f6b51b" stroke="#713f12" stroke-width="3"/>

        <path d="M68 151 Q59 171 58 185"
          fill="none" stroke="#713f12" stroke-width="8"/>
        <path d="M90 151 Q98 171 99 185"
          fill="none" stroke="#713f12" stroke-width="8"/>

        <path d="
          M67 27 Q89 25 102 45
          Q115 66 111 95
          Q106 129 89 153
          Q75 168 60 158
          Q46 148 50 126
          Q55 99 58 71 Q60 47 67 27 Z"
          fill="#facc15" stroke="#713f12" stroke-width="5"/>

        <path d="M68 28 Q66 17 73 12 Q82 16 81 28"
          fill="#8b5a16" stroke="#4b2b0a" stroke-width="4"/>

        <!-- worried eyes -->
        <ellipse cx="77" cy="63" rx="7" ry="10"
          fill="#fff" stroke="#713f12" stroke-width="2"/>
        <ellipse cx="97" cy="62" rx="7" ry="10"
          fill="#fff" stroke="#713f12" stroke-width="2"/>
        <circle cx="78" cy="67" r="3.5" fill="#111"/>
        <circle cx="98" cy="66" r="3.5" fill="#111"/>

        <ellipse cx="88" cy="87" rx="7" ry="9"
          fill="#7f1d1d" stroke="#713f12" stroke-width="3"/>

      </g>
    </svg>`
  ],

  // ============================================================
  // PINEAPPLE
  // viewBox: 0 0 140 160
  // ============================================================

  pineapple: [

    // IDLE
    `<svg xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 140 160"
      preserveAspectRatio="xMidYMid meet">
      <g stroke-linecap="round" stroke-linejoin="round">

        <!-- leaves -->
        <path d="M70 47 L48 14 Q67 19 71 32
                 Q76 12 88 7 Q87 28 80 39
                 Q99 21 108 27 Q94 44 80 52"
          fill="#3f8f2f" stroke="#28551e" stroke-width="4"/>

        <!-- body -->
        <ellipse cx="70" cy="98" rx="40" ry="49"
          fill="#f5a623" stroke="#7c3f0b" stroke-width="5"/>

        <!-- pineapple pattern -->
        <g stroke="#c77710" stroke-width="2" opacity=".8">
          <path d="M42 70 L92 126"/>
          <path d="M31 86 L79 139"/>
          <path d="M54 57 L106 113"/>
          <path d="M98 68 L47 128"/>
          <path d="M109 87 L65 138"/>
          <path d="M84 57 L35 110"/>
        </g>

        <!-- eyes -->
        <ellipse cx="56" cy="91" rx="6" ry="8"
          fill="#fff" stroke="#713f12" stroke-width="2"/>
        <ellipse cx="82" cy="91" rx="6" ry="8"
          fill="#fff" stroke="#713f12" stroke-width="2"/>
        <circle cx="58" cy="93" r="3" fill="#111"/>
        <circle cx="84" cy="93" r="3" fill="#111"/>

        <!-- smile -->
        <path d="M58 108 Q70 119 83 108"
          fill="none" stroke="#713f12" stroke-width="4"/>

        <!-- feet -->
        <path d="M51 139 Q45 148 38 151"
          fill="none" stroke="#713f12" stroke-width="5"/>
        <path d="M89 139 Q95 148 102 151"
          fill="none" stroke="#713f12" stroke-width="5"/>

      </g>
    </svg>`,

    // SCARED
    `<svg xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 140 160"
      preserveAspectRatio="xMidYMid meet">
      <g stroke-linecap="round" stroke-linejoin="round">

        <path d="M70 47 L48 14 Q67 19 71 32
                 Q76 12 88 7 Q87 28 80 39
                 Q99 21 108 27 Q94 44 80 52"
          fill="#3f8f2f" stroke="#28551e" stroke-width="4"/>

        <ellipse cx="70" cy="98" rx="40" ry="49"
          fill="#f5a623" stroke="#7c3f0b" stroke-width="5"/>

        <g stroke="#c77710" stroke-width="2" opacity=".8">
          <path d="M42 70 L92 126"/>
          <path d="M31 86 L79 139"/>
          <path d="M54 57 L106 113"/>
          <path d="M98 68 L47 128"/>
          <path d="M109 87 L65 138"/>
        </g>

        <!-- scared face -->
        <ellipse cx="55" cy="88" rx="8" ry="11"
          fill="#fff" stroke="#713f12" stroke-width="2"/>
        <ellipse cx="84" cy="88" rx="8" ry="11"
          fill="#fff" stroke="#713f12" stroke-width="2"/>
        <circle cx="57" cy="91" r="3" fill="#111"/>
        <circle cx="86" cy="91" r="3" fill="#111"/>

        <ellipse cx="70" cy="112" rx="8" ry="11"
          fill="#7f1d1d" stroke="#713f12" stroke-width="3"/>

        <!-- arms -->
        <path d="M34 101 Q18 92 13 79"
          fill="none" stroke="#7c3f0b" stroke-width="5"/>
        <path d="M106 101 Q122 92 127 79"
          fill="none" stroke="#7c3f0b" stroke-width="5"/>

      </g>
    </svg>`
  ],

  // ============================================================
  // MONKEY
  // viewBox: 0 0 180 180
  // ============================================================

  monkey: [

    // IDLE
    `<svg xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 180 180"
      preserveAspectRatio="xMidYMid meet">
      <g stroke-linecap="round" stroke-linejoin="round">

        <!-- tail -->
        <path d="M132 106 Q169 100 157 68 Q151 54 139 62"
          fill="none" stroke="#6b3414" stroke-width="10"/>

        <!-- legs -->
        <path d="M70 134 Q57 149 49 163"
          fill="none" stroke="#633014" stroke-width="11"/>
        <path d="M106 134 Q119 149 127 163"
          fill="none" stroke="#633014" stroke-width="11"/>

        <!-- body -->
        <ellipse cx="88" cy="112" rx="43" ry="42"
          fill="#783f1d" stroke="#3f1d0b" stroke-width="5"/>

        <!-- ears -->
        <circle cx="47" cy="66" r="20"
          fill="#8b4a25" stroke="#3f1d0b" stroke-width="5"/>
        <circle cx="129" cy="66" r="20"
          fill="#8b4a25" stroke="#3f1d0b" stroke-width="5"/>

        <!-- head -->
        <circle cx="88" cy="66" r="44"
          fill="#78401e" stroke="#3f1d0b" stroke-width="5"/>

        <!-- muzzle -->
        <ellipse cx="88" cy="79" rx="29" ry="23"
          fill="#d69a5c" stroke="#5c2c12" stroke-width="4"/>

        <!-- eyes -->
        <ellipse cx="73" cy="58" rx="7" ry="9" fill="#fff"/>
        <ellipse cx="103" cy="58" rx="7" ry="9" fill="#fff"/>
        <circle cx="76" cy="60" r="3.5" fill="#111"/>
        <circle cx="106" cy="60" r="3.5" fill="#111"/>

        <!-- nose -->
        <ellipse cx="88" cy="76" rx="7" ry="5" fill="#3f1d0b"/>

        <!-- grin -->
        <path d="M73 87 Q88 101 104 87"
          fill="none" stroke="#3f1d0b" stroke-width="4"/>

        <!-- arms -->
        <path d="M53 108 Q34 121 29 138"
          fill="none" stroke="#633014" stroke-width="11"/>
        <path d="M123 108 Q142 121 147 138"
          fill="none" stroke="#633014" stroke-width="11"/>

      </g>
    </svg>`,

    // WALK
    `<svg xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 180 180"
      preserveAspectRatio="xMidYMid meet">
      <g stroke-linecap="round" stroke-linejoin="round">

        <path d="M132 106 Q169 100 157 68 Q151 54 139 62"
          fill="none" stroke="#6b3414" stroke-width="10"/>

        <path d="M69 133 Q47 143 31 153"
          fill="none" stroke="#633014" stroke-width="11"/>
        <path d="M106 133 Q125 145 143 151"
          fill="none" stroke="#633014" stroke-width="11"/>

        <ellipse cx="88" cy="110" rx="43" ry="42"
          fill="#783f1d" stroke="#3f1d0b" stroke-width="5"/>

        <circle cx="47" cy="65" r="20"
          fill="#8b4a25" stroke="#3f1d0b" stroke-width="5"/>
        <circle cx="129" cy="65" r="20"
          fill="#8b4a25" stroke="#3f1d0b" stroke-width="5"/>

        <circle cx="88" cy="65" r="44"
          fill="#78401e" stroke="#3f1d0b" stroke-width="5"/>

        <ellipse cx="88" cy="78" rx="29" ry="23"
          fill="#d69a5c" stroke="#5c2c12" stroke-width="4"/>

        <ellipse cx="73" cy="57" rx="7" ry="9" fill="#fff"/>
        <ellipse cx="103" cy="57" rx="7" ry="9" fill="#fff"/>
        <circle cx="76" cy="59" r="3.5" fill="#111"/>
        <circle cx="106" cy="59" r="3.5" fill="#111"/>

        <ellipse cx="88" cy="75" rx="7" ry="5" fill="#3f1d0b"/>

        <path d="M73 86 Q88 99 104 86"
          fill="none" stroke="#3f1d0b" stroke-width="4"/>

        <path d="M54 106 Q37 91 29 78"
          fill="none" stroke="#633014" stroke-width="11"/>
        <path d="M122 106 Q141 118 151 132"
          fill="none" stroke="#633014" stroke-width="11"/>

      </g>
    </svg>`
  ],

  // ============================================================
  // BAT
  // ============================================================

  bat: [

    `<svg xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 180 120"
      preserveAspectRatio="xMidYMid meet">
      <g stroke-linejoin="round">

        <!-- wings -->
        <path d="
          M76 56
          Q48 20 12 29
          Q30 43 20 67
          Q44 54 63 78
          Z"
          fill="#3f2b56" stroke="#1f162b" stroke-width="5"/>

        <path d="
          M104 56
          Q132 20 168 29
          Q150 43 160 67
          Q136 54 117 78
          Z"
          fill="#3f2b56" stroke="#1f162b" stroke-width="5"/>

        <!-- body -->
        <ellipse cx="90" cy="66" rx="28" ry="31"
          fill="#282033" stroke="#130f19" stroke-width="5"/>

        <!-- ears -->
        <path d="M70 46 L72 18 L88 39"
          fill="#34243f" stroke="#130f19" stroke-width="4"/>
        <path d="M110 46 L108 18 L92 39"
          fill="#34243f" stroke="#130f19" stroke-width="4"/>

        <!-- eyes -->
        <ellipse cx="80" cy="61" rx="6" ry="7" fill="#ef4444"/>
        <ellipse cx="100" cy="61" rx="6" ry="7" fill="#ef4444"/>
        <circle cx="81" cy="61" r="2" fill="#fff"/>
        <circle cx="101" cy="61" r="2" fill="#fff"/>

        <!-- fangs -->
        <path d="M81 77 L86 88 L90 77"
          fill="#fff" stroke="#ddd" stroke-width="1"/>
        <path d="M90 77 L95 88 L100 77"
          fill="#fff" stroke="#ddd" stroke-width="1"/>

      </g>
    </svg>`,

    `<svg xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 180 120"
      preserveAspectRatio="xMidYMid meet">
      <g stroke-linejoin="round">

        <!-- wings down -->
        <path d="
          M76 57
          Q42 59 15 92
          Q43 84 60 101
          Q61 77 78 74 Z"
          fill="#3f2b56" stroke="#1f162b" stroke-width="5"/>

        <path d="
          M104 57
          Q138 59 165 92
          Q137 84 120 101
          Q119 77 102 74 Z"
          fill="#3f2b56" stroke="#1f162b" stroke-width="5"/>

        <ellipse cx="90" cy="66" rx="28" ry="31"
          fill="#282033" stroke="#130f19" stroke-width="5"/>

        <path d="M70 46 L72 18 L88 39"
          fill="#34243f" stroke="#130f19" stroke-width="4"/>
        <path d="M110 46 L108 18 L92 39"
          fill="#34243f" stroke="#130f19" stroke-width="4"/>

        <ellipse cx="80" cy="61" rx="6" ry="7" fill="#ef4444"/>
        <ellipse cx="100" cy="61" rx="6" ry="7" fill="#ef4444"/>

        <path d="M81 77 L86 88 L90 77" fill="#fff"/>
        <path d="M90 77 L95 88 L100 77" fill="#fff"/>

      </g>
    </svg>`
  ],

  // ============================================================
  // GORILLA BOSS
  // ============================================================

  gorilla: [

    // IDLE
    `<svg xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 240 220"
      preserveAspectRatio="xMidYMid meet">
      <g stroke-linecap="round" stroke-linejoin="round">

        <!-- huge arms -->
        <path d="M75 100 Q38 111 27 159 Q22 181 42 188"
          fill="none" stroke="#292524" stroke-width="32"/>
        <path d="M165 100 Q202 111 213 159 Q218 181 198 188"
          fill="none" stroke="#292524" stroke-width="32"/>

        <!-- body -->
        <ellipse cx="120" cy="135" rx="67" ry="67"
          fill="#292524" stroke="#120f0e" stroke-width="7"/>

        <!-- chest -->
        <ellipse cx="120" cy="142" rx="42" ry="45"
          fill="#57534e"/>

        <!-- head -->
        <ellipse cx="120" cy="73" rx="52" ry="48"
          fill="#292524" stroke="#120f0e" stroke-width="7"/>

        <!-- brow -->
        <path d="M81 58 Q120 37 159 58"
          fill="none" stroke="#120f0e" stroke-width="13"/>

        <!-- muzzle -->
        <ellipse cx="120" cy="87" rx="34" ry="24"
          fill="#78716c" stroke="#1c1917" stroke-width="4"/>

        <!-- nostrils -->
        <ellipse cx="108" cy="82" rx="5" ry="4" fill="#111"/>
        <ellipse cx="132" cy="82" rx="5" ry="4" fill="#111"/>

        <!-- angry eyes -->
        <path d="M91 65 Q102 58 110 66"
          fill="none" stroke="#ef4444" stroke-width="5"/>
        <path d="M130 66 Q139 58 150 65"
          fill="none" stroke="#ef4444" stroke-width="5"/>

        <!-- mouth -->
        <path d="M101 98 Q120 105 139 98"
          fill="none" stroke="#1c1917" stroke-width="5"/>

        <!-- fists -->
        <circle cx="39" cy="184" r="24"
          fill="#35302e" stroke="#120f0e" stroke-width="6"/>
        <circle cx="201" cy="184" r="24"
          fill="#35302e" stroke="#120f0e" stroke-width="6"/>

      </g>
    </svg>`,

    // ATTACK
    `<svg xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 240 220"
      preserveAspectRatio="xMidYMid meet">
      <g stroke-linecap="round" stroke-linejoin="round">

        <!-- attacking arm -->
        <path d="M75 106 Q42 91 20 59"
          fill="none" stroke="#292524" stroke-width="34"/>
        <circle cx="20" cy="50" r="25"
          fill="#35302e" stroke="#120f0e" stroke-width="6"/>

        <path d="M165 105 Q196 125 205 169"
          fill="none" stroke="#292524" stroke-width="34"/>
        <circle cx="205" cy="181" r="25"
          fill="#35302e" stroke="#120f0e" stroke-width="6"/>

        <ellipse cx="120" cy="137" rx="67" ry="67"
          fill="#292524" stroke="#120f0e" stroke-width="7"/>

        <ellipse cx="120" cy="142" rx="42" ry="45"
          fill="#57534e"/>

        <ellipse cx="120" cy="74" rx="52" ry="48"
          fill="#292524" stroke="#120f0e" stroke-width="7"/>

        <path d="M80 58 Q120 35 160 58"
          fill="none" stroke="#120f0e" stroke-width="13"/>

        <ellipse cx="120" cy="88" rx="34" ry="24"
          fill="#78716c" stroke="#1c1917" stroke-width="4"/>

        <path d="M91 65 L109 72"
          stroke="#ef4444" stroke-width="5"/>
        <path d="M149 65 L131 72"
          stroke="#ef4444" stroke-width="5"/>

        <!-- roar -->
        <ellipse cx="120" cy="99" rx="19" ry="13"
          fill="#450a0a" stroke="#111" stroke-width="4"/>

        <path d="M105 92 L110 101 L115 92
                 M125 92 L130 101 L135 92"
          fill="#fff" stroke="#ddd" stroke-width="1"/>

      </g>
    </svg>`
  ],

  platform_left: [
    `<svg width="40" height="60" viewBox="0 0 40 60" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none">
      <path d="M 40 10 L 20 10 C 10 10 5 15 5 25 L 5 45 C 5 55 15 60 40 60 Z" fill="#522606" stroke="#291508" stroke-width="4"/>
      <path d="M 40 0 L 20 0 C 8 0 0 8 0 20 L 0 25 C 10 15 20 10 40 10 Z" fill="#15803d" stroke="#052e16" stroke-width="3"/>
      <!-- Moss details -->
      <path d="M 5 25 Q 15 35 25 25" fill="#16a34a"/>
    </svg>`
  ],

  platform_mid: [
    `<svg width="40" height="60" viewBox="0 0 40 60" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none">
      <rect x="0" y="10" width="40" height="50" fill="#522606" stroke="#291508" stroke-width="4"/>
      <rect x="0" y="0" width="40" height="15" fill="#15803d" stroke="#052e16" stroke-width="3"/>
      <!-- Grass blades -->
      <path d="M 5 15 L 10 25 L 15 15 M 25 15 L 30 25 L 35 15" fill="#16a34a"/>
    </svg>`
  ],

  platform_right: [
    `<svg width="40" height="60" viewBox="0 0 40 60" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none">
      <path d="M 0 10 L 20 10 C 30 10 35 15 35 25 L 35 45 C 35 55 25 60 0 60 Z" fill="#522606" stroke="#291508" stroke-width="4"/>
      <path d="M 0 0 L 20 0 C 32 0 40 8 40 20 L 40 25 C 30 15 20 10 0 10 Z" fill="#15803d" stroke="#052e16" stroke-width="3"/>
      <!-- Moss details -->
      <path d="M 35 25 Q 25 35 15 25" fill="#16a34a"/>
    </svg>`
  ]
};
