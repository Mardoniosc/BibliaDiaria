# Relatório dos dados bíblicos

> Gerado automaticamente por `npm run bible:build`. Não edite manualmente.

## Fonte

* Repositório: https://github.com/Dancrf/biblia-db @ `c5feeff`
* `biblia.json` SHA-256: `9d1a81755dcfddebfcb962c11d1746c20c53c0c3753657c5ffa5bbcd99094ac6`
* Tradução: Bíblia Católica, Pe. Manuel de Matos Soares (1956)
* Versão dos dados gerados: `d3ce1728cc886255`

## Totais

| | Fonte | Publicado |
|---|---|---|
| Livros | 73 | 73 |
| Capítulos | 1334 | 1334 |
| Registros de versículo | 35624 | 35591 |
| Tamanho | — | 4688 KB em 73 arquivos |

A diferença de registros vem apenas da errata (duplicatas removidas, registros divididos unidos e notas removidas).

## Sanitização automática

| Regra | Versículos alterados | Descrição |
|---|---|---|
| `soft-hyphen` | 13 | Remove hífens invisíveis (U+00AD) herdados da diagramação. |
| `ver-nota` | 1722 | Remove o marcador "(ver nota)": as notas não fazem parte do conjunto de dados. |
| `accent-apostrophe` | 11 | Corrige crase/acento digitados como apóstrofo: "A’" → "À", "E’" → "É", "O ’" → "Ó". |
| `underscore` | 12 | Remove sublinhados de marcação em torno de palavras acrescentadas: "_(dar)_" → "(dar)". |
| `trailing-footnote-digit` | 15 | Remove chamada de nota de rodapé colada ao fim do versículo (ex.: "disse:1"). |
| `ocr-lh` | 87 | Corrige "I" maiúsculo lido no lugar de "l" em pronomes enclíticos ("disse-Ihes" → "disse-lhes"). |
| `whitespace` | 399 | Normaliza espaços (duplos, nas pontas). |
| `space-before-punctuation` | 380 | Remove espaço antes de pontuação e depois de "(" (ex.: "isto ?" → "isto?"). |

<details><summary><code>soft-hyphen</code> — exemplos</summary>

* **Nm 3,18**: «Filhos de Ger­son: Lební e Semei.» → «Filhos de Gerson: Lební e Semei.»
* **1Sm 19,8**: «Quando recomeçou a guerra, Davide, saindo, com­bateu contra os Filisteus, fazendo neles grande destroço e obrigando-os a fugir diante dele» → «Quando recomeçou a guerra, Davide, saindo, combateu contra os Filisteus, fazendo neles grande destroço e obrigando-os a fugir diante dele»
* **2Sm 13,15**: «Amnon ganhou-lhe uma extrema aversão, de sorte que o ódio que concebeu contra ela excedia muito o amor que antes lhe tivera. Amnon disse-lhe: Levan­ta-te, e vai-te.» → «Amnon ganhou-lhe uma extrema aversão, de sorte que o ódio que concebeu contra ela excedia muito o amor que antes lhe tivera. Amnon disse-lhe: Levanta-te, e vai-te.»

</details>

<details><summary><code>ver-nota</code> — exemplos</summary>

* **Lv 5,1**: «Se alguém chamado como testemunha, depois de ter ouvido a ajuramentação, peca não declarando o que viu ou o que sabe, carregará com a sua iniquidade. (ver nota)» → «Se alguém chamado como testemunha, depois de ter ouvido a ajuramentação, peca não declarando o que viu ou o que sabe, carregará com a sua iniquidade.»
* **Lv 10,6**: «Moisés disse a Aarão e a Eleazar, e a Itamar, seus filhos: Não descubrais a cabeça, nem rasgueis as vossas vestes, não suceda morrerdes vós, e levantar-se a ira do Senhor contra o povo. Vossos irmãos e toda a casa de Israel chorem o incêndio que o Senhor suscitou: (ver nota)» → «Moisés disse a Aarão e a Eleazar, e a Itamar, seus filhos: Não descubrais a cabeça, nem rasgueis as vossas vestes, não suceda morrerdes vós, e levantar-se a ira do Senhor contra o povo. Vossos irmãos e toda a casa de Israel chorem o incêndio que o Senhor suscitou:»
* **Lv 11,32**: «Tudo aquilo sobre que cair alguma coisa dos seus cadáveres, ficará contaminado, quer seja um vaso de pau, ou uma veste ou uma pele, ou um pano da Cilícia: qualquer instrumento que serve para fazer alguma obra, se lavará em água, e será impuro até à tarde, e deste modo será depois purificado. (ver nota)» → «Tudo aquilo sobre que cair alguma coisa dos seus cadáveres, ficará contaminado, quer seja um vaso de pau, ou uma veste ou uma pele, ou um pano da Cilícia: qualquer instrumento que serve para fazer alguma obra, se lavará em água, e será impuro até à tarde, e deste modo será depois purificado.»

</details>

<details><summary><code>accent-apostrophe</code> — exemplos</summary>

* **Tb 14,5**: «A’ hora da morte, chamou à sua presença Tobias, seu filho, e sete jovens filhos deste, seus netos, e disse-Ihes:» → «À hora da morte, chamou à sua presença Tobias, seu filho, e sete jovens filhos deste, seus netos, e disse-Ihes:»
* **Jó 19,20**: «A’ minha pele, consumidas as carnes, pegaram-se os meus ossos, e só me restam os lábios ao redor dos meus dentes.» → «À minha pele, consumidas as carnes, pegaram-se os meus ossos, e só me restam os lábios ao redor dos meus dentes.»
* **Jó 38,31**: «E’s tu porventura que fazes aparecer as constelações, a seu tempo, e girar a Ursa com os seus filhos?» → «És tu porventura que fazes aparecer as constelações, a seu tempo, e girar a Ursa com os seus filhos?»

</details>

<details><summary><code>underscore</code> — exemplos</summary>

* **Ex 33,1**: «O Senhor falou a Moisés, dizendo: Vai, sai deste lugar tu e o teu povo, que tiraste da terra do Egipto, para a terra que jurei (dar)_ a Abraão, a Isaac e a Jacob, dizendo: Eu a darei à tua posteridade.» → «O Senhor falou a Moisés, dizendo: Vai, sai deste lugar tu e o teu povo, que tiraste da terra do Egipto, para a terra que jurei (dar)  a Abraão, a Isaac e a Jacob, dizendo: Eu a darei à tua posteridade.»
* **1Rs 3,26**: «A mulher, porém, cujo filho estava vivo, disse ao rei (porque as suas entranhas se enterneceram por seu filho)_: Senhor, peço-te que dês a ela o menino vivo, que não o mates. A outra, pelo contrário, dizia: Não seja nem para mim, nem para ti, mas divida-se.» → «A mulher, porém, cujo filho estava vivo, disse ao rei (porque as suas entranhas se enterneceram por seu filho) : Senhor, peço-te que dês a ela o menino vivo, que não o mates. A outra, pelo contrário, dizia: Não seja nem para mim, nem para ti, mas divida-se.»
* **2Rs 4,6**: «Cheias que foram as vasilhas, disse ela a um de seus filhos: Chega-me cá ainda alguma outra vasilha. Ele respondeu-lhe: Não tenho mais. E o azeite cessou _(de se multiplicar).» → «Cheias que foram as vasilhas, disse ela a um de seus filhos: Chega-me cá ainda alguma outra vasilha. Ele respondeu-lhe: Não tenho mais. E o azeite cessou  (de se multiplicar).»

</details>

<details><summary><code>trailing-footnote-digit</code> — exemplos</summary>

* **Jó 12,1**: «Mas Job, respondendo, disse:1» → «Mas Job, respondendo, disse:»
* **Jó 15,1**: «Então, respondendo Elifaz de Teman, disse:1» → «Então, respondendo Elifaz de Teman, disse:»
* **Sl 59,10**: «Moab é como que a bacia para me levar; poisarei o meu calçado sobre Edom, triunfarei da Filisteia."1» → «Moab é como que a bacia para me levar; poisarei o meu calçado sobre Edom, triunfarei da Filisteia."»

</details>

<details><summary><code>ocr-lh</code> — exemplos</summary>

* **Gn 37,15**: «e, andando errante pelo campo, um homem encontrou-o e perguntou-Ihe o que procurava.» → «e, andando errante pelo campo, um homem encontrou-o e perguntou-lhe o que procurava.»
* **Lv 27,2**: «Fala aos filhos de Israel, e dize-Ihes: Se um homem fizer um voto a Deus, avaliar-se-ão as pessoas relativamente ao Senhor, como tu as avalias.» → «Fala aos filhos de Israel, e dize-lhes: Se um homem fizer um voto a Deus, avaliar-se-ão as pessoas relativamente ao Senhor, como tu as avalias.»
* **Dt 5,30**: «Vai e dize-Ihes: Voltai para as vossas tendas.» → «Vai e dize-lhes: Voltai para as vossas tendas.»

</details>

<details><summary><code>whitespace</code> — exemplos</summary>

* **Gn 1,14**: «Disse também Deus: Sejam feitos luzeiros no firmamento do céu, que separem o dia da noite e sirvam para sinais, e que distingam as estações, os dias e os anos, » → «Disse também Deus: Sejam feitos luzeiros no firmamento do céu, que separem o dia da noite e sirvam para sinais, e que distingam as estações, os dias e os anos,»
* **Gn 1,17**: «E colocou-as no firmamento do céu, para luzirem sobre a terra, » → «E colocou-as no firmamento do céu, para luzirem sobre a terra,»
* **Gn 1,29**: «E Deus disse: Eis que vos dei todas as ervas, que dão semente sobre a terra, e todas as árvores, que encerram em si mesmas a semente do seu gênero, para que vos sirvam de alimento, » → «E Deus disse: Eis que vos dei todas as ervas, que dão semente sobre a terra, e todas as árvores, que encerram em si mesmas a semente do seu gênero, para que vos sirvam de alimento,»

</details>

<details><summary><code>space-before-punctuation</code> — exemplos</summary>

* **Gn 20,10**: «E, continuando ainda as suas queixas, disse: o que tiveste em vista fazendo isto ?» → «E, continuando ainda as suas queixas, disse: o que tiveste em vista fazendo isto?»
* **Gn 41,34**: «este ;(homem) estabeleça superintendentes por todas as províncias: a quinta parte dos frutos nos sete anos de fertilidade,» → «este;(homem) estabeleça superintendentes por todas as províncias: a quinta parte dos frutos nos sete anos de fertilidade,»
* **Ex 39,4**: «e ( fez) duas ourelas ligadas entre si em um e outro lado das extremidades (do éfode),» → «e (fez) duas ourelas ligadas entre si em um e outro lado das extremidades (do éfode),»

</details>

## Errata (correções pontuais)

| Id | Operação | Referência | Motivo |
|---|---|---|---|
| `js-8-9-dup` | delete | Js 8,9 | Versículo duplicado; a primeira cópia tem erro de digitação ("entro" por "entre"). |
| `2sm-22-48-dup` | delete | 2Sm 22,48 | Versículo duplicado (cópias idênticas). |
| `est-1-12-split` | merge | Est 1,12 | O versículo 12 estava dividido em dois registros, em ordem invertida; unidos na ordem do texto (recusa da rainha → ira do rei → v. 13). |
| `job-34-20-split` | merge | Jó 34,20 | O versículo 20 estava dividido em dois registros; unidos sem alteração de texto. |
| `sl-106-43-dup` | delete | Sl 106,43 | Versículo duplicado (idêntico após remover "(ver nota)"). |
| `sl-118-126-dup` | delete | Sl 118,126 | Versículo duplicado; mantida a cópia com acentuação correta ("É tempo"). |
| `eclo-10-26-dup` | delete | Eclo 10,26 | Versículo duplicado (cópias idênticas). |
| `dn-2-28-split` | merge | Dn 2,28 | O versículo 28 estava dividido em dois registros, em ordem invertida; unidos na ordem do texto. |
| `dn-13-15-dup` | delete | Dn 13,15 | Versículo duplicado (cópias idênticas). |
| `os-11-1-split` | merge | Os 11,1 | O versículo 1 estava dividido em dois registros (como na Vulgata, a frase sobre o rei de Israel abre o capítulo 11); unidos. |
| `lc-9-41-note` | delete | Lc 9,41 | Registro duplicado que era uma remissão de nota de rodapé, não texto bíblico. |
| `rm-8-26-dup` | delete | Rm 8,26 | Versículo duplicado (cópias idênticas). |
| `esd-6-9-contam` | delete | Esd 6,9 | Texto de Esdras 4,9 inserido por erro em Esdras 6. |
| `esd-6-10-contam` | delete | Esd 6,10 | Texto de Esdras 4,10 inserido por erro em Esdras 6. |
| `esd-6-11-contam` | delete | Esd 6,11 | Texto de Esdras 4,11 inserido por erro em Esdras 6. |
| `esd-6-12-contam` | delete | Esd 6,12 | Texto de Esdras 4,12 inserido por erro em Esdras 6. |
| `esd-6-13-contam` | delete | Esd 6,13 | Texto de Esdras 4,13 inserido por erro em Esdras 6. |
| `esd-6-14-contam` | delete | Esd 6,14 | Texto de Esdras 4,14 inserido por erro em Esdras 6. |
| `esd-6-15-contam` | delete | Esd 6,15 | Texto de Esdras 4,15 inserido por erro em Esdras 6. |
| `esd-6-16-contam` | delete | Esd 6,16 | Texto de Esdras 4,16 inserido por erro em Esdras 6. |
| `esd-6-17-contam` | delete | Esd 6,17 | Texto de Esdras 4,17 inserido por erro em Esdras 6. |
| `esd-6-18-contam` | delete | Esd 6,18 | Texto de Esdras 4,18 inserido por erro em Esdras 6. |
| `esd-6-19-contam` | delete | Esd 6,19 | Texto de Esdras 4,19 inserido por erro em Esdras 6. |
| `esd-6-19-dup` | delete | Esd 6,19 | Versículo duplicado (cópias idênticas). |
| `esd-6-20-contam` | delete | Esd 6,20 | Texto de Esdras 4,20 inserido por erro em Esdras 6. |
| `esd-6-21-contam` | delete | Esd 6,21 | Texto de Esdras 4,21 inserido por erro em Esdras 6. |
| `esd-6-22-contam` | delete | Esd 6,22 | Texto de Esdras 4,22 inserido por erro em Esdras 6. |
| `esd-6-23-contam` | delete | Esd 6,23 | Texto de Esdras 4,23 inserido por erro em Esdras 6 (o capítulo 6 tem 22 versículos). |
| `esd-6-24-contam` | delete | Esd 6,24 | Texto de Esdras 4,24 inserido por erro em Esdras 6 (o capítulo 6 tem 22 versículos). |
| `esd-6-note` | chapterNote | Esd 6 | Informar a lacuna ao leitor. |
| `ct-7-13-note` | delete | Ct 7,13 | O registro era uma nota explicativa (cita Gn 30,14), não o texto do versículo. |
| `ct-7-14-renumber` | renumber | Ct 7,14 | A nota removida acima ocupava o número 13 e empurrou o último versículo para 14. O capítulo segue a numeração latina (v. 11 "saiamos ao campo", v. 12 "às vinhas"), na qual este texto é o v. 13 e o capítulo tem 13 versículos. |
| `sl-132-1-copy` | delete | Sl 132,1 | O registro é cópia exata do Sl 133,1 (encontrado na varredura de textos idênticos do G4); o v. 2 ("como um azeite precioso…") confirma que o capítulo é o salmo da união dos irmãos. |
| `sl-132-note` | chapterNote | Sl 132 | Informar a lacuna ao leitor. |
| `is-9-16-copy` | delete | Is 9,16 | O registro repete literalmente o v. 15. |
| `is-9-note` | chapterNote | Is 9 | Informar a lacuna ao leitor. |
| `job-38-35-copy` | delete | Jó 38,35 | O registro repete literalmente o v. 34. |
| `is-13-1-footnote` | replace | Is 13,1 | Chamada de nota de rodapé no fim do versículo. |
| `is-33-7-markup` | replace | Is 33,7 | Marcação de edição "{1:…}" residual. |
| `is-41-4-markup` | replace | Is 41,4 | Marcação de edição "{1:…]" residual. |
| `is-47-14-markup` | replace | Is 47,14 | Marcação de edição "{1:…}" residual. |
| `jr-49-2-markup` | replace | Jr 49,2 | Marcação de edição "[…}" residual. |
| `at-7-3-markup` | replace | At 7,3 | Colchetes residuais na remissão. |
| `at-13-33-markup` | replace | At 13,33 | Colchete residual na remissão. |
| `sb-19-2-markup` | replace | Sb 19,2 | Asterisco de nota residual. |
| `jr-31-24-ocr` | replace | Jr 31,24 | Erro de conversão: "®" no lugar das letras "es" ("os lavradores e os que pastoreiam"). |
| `ml-3-6-ocr` | replace | Ml 3,6 | Erro de digitalização: algarismo "6" no lugar do vocativo "ó". |

## Numeração com lacunas (preservada)

A tradução funde alguns versículos (ex.: Gn 15,3 contém o v. 4). A numeração original é mantida. 112 capítulos têm lacunas ou não começam no versículo 1:

* **Gênesis**: 15 (sem 4)
* **Josué**: 5 (sem 4); 22 (sem 4); 24 (sem 19)
* **Rute**: 1 (sem 19)
* **2 Reis**: 19 (sem 22)
* **1 Crônicas**: 1 (sem 11); 5 (sem 2); 10 (sem 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25); 11 (sem 26)
* **Esdras**: 6 (sem 9, 10, 11, 12, 13); 8 (sem 3)
* **Judite**: 8 (sem 4)
* **Ester**: 16 (sem 7)
* **Jó**: 3 (sem 24); 18 (sem 12); 34 (sem 18); 38 (sem 35)
* **Salmos**: 36 (sem 16); 115 (começa no v. 10); 132 (começa no v. 2); 147 (começa no v. 12)
* **Provérbios**: 1 (sem 5, 25, 27); 2 (sem 5, 7); 3 (sem 2, 5, 25, 27); 4 (sem 5, 22, 25); 5 (sem 2, 22); 6 (sem 2, 7, 22, 25, 27); 7 (sem 2, 5, 7, 22); 8 (sem 2, 5, 7, 27); 9 (sem 2, 5, 7); 10 (sem 22, 25, 27); 11 (sem 7, 22, 25, 27); 12 (sem 2, 5, 7); 13 (sem 2); 14 (sem 7, 22, 27); 15 (sem 2, 7, 25, 27); 16 (sem 2, 22, 25, 27); 17 (sem 2, 5, 7, 22, 25, 27); 18 (sem 5); 20 (sem 22, 27); 21 (sem 7, 22, 27); 22 (sem 2, 22, 27); 23 (sem 5); 24 (sem 2, 5, 7); 25 (sem 2, 5, 7, 25); 26 (sem 2, 7); 27 (sem 7); 29 (sem 2, 7, 22); 30 (sem 7); 31 (sem 2)
* **Cântico dos Cânticos**: 3 (sem 7); 4 (sem 7); 5 (sem 5, 7); 6 (sem 2); 7 (sem 5, 7); 8 (sem 2, 7)
* **Sabedoria**: 9 (sem 5); 12 (sem 7)
* **Eclesiástico**: 1 (sem 7, 32); 3 (sem 22); 4 (sem 2, 7); 5 (sem 2); 7 (sem 27); 8 (sem 7); 9 (sem 7); 10 (sem 7, 22); 12 (sem 2, 7); 13 (sem 27); 14 (sem 2, 5, 7); 15 (sem 7); 17 (sem 2, 5, 7); 19 (sem 2, 7); 20 (sem 2); 21 (sem 7); 22 (sem 2); 23 (sem 22, 25, 27); 24 (sem 2); 26 (sem 2); 27 (sem 2, 7); 28 (sem 5, 7); 30 (sem 22, 23, 25); 31 (sem 7, 22, 25, 27); 32 (sem 7); 33 (sem 5); 34 (sem 27); 38 (sem 22); 39 (sem 2, 5, 7); 40 (sem 22, 27); 41 (sem 2); 44 (sem 7); 45 (sem 5, 27); 46 (sem 2, 5, 7); 47 (sem 7); 48 (sem 2, 7, 25); 49 (sem 2); 50 (sem 5, 7); 51 (sem 5, 7, 22)
* **Isaías**: 5 (sem 2); 9 (sem 16); 14 (sem 7); 25 (sem 2); 26 (sem 2, 7)
* **Jeremias**: 1 (sem 15); 18 (sem 5); 42 (sem 4)
* **Ezequiel**: 2 (sem 4); 29 (sem 2); 36 (sem 23)
* **Mateus**: 9 (sem 34)
* **Filipenses**: 2 (sem 29)
* **3 João**: 1 (sem 3)

## Salmos

O saltério segue a numeração da Vulgata/Septuaginta (ex.: o Salmo "O Senhor me apascenta" é o 22, que corresponde ao 23 na numeração hebraica). Algumas marcações de versículo da numeração hebraica, como "(10,1)", fazem parte do texto da fonte e foram mantidas.
