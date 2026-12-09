// Conocimiento de lesiones para quien no tiene formación sanitaria: catálogo
// de las lesiones típicas del fútbol sala (qué es, por qué pasa, qué hacer al
// principio, cuándo derivar, tiempos orientativos) y la lógica que, al
// escribir el nombre, deduce zona, lado, tipo y punto del cuerpo.
// Es información ORIENTATIVA para entender y organizarse: el diagnóstico y
// el alta los decide siempre el médico o el fisio. Lógica pura, sin red.

import { ZONAS_CUERPO } from './cuerpoLesiones.js'
import { FRENTE, ESPALDA } from './cuerpoGeometria.js'

export const AVISO_SANITARIO = 'Orientación general para entender la situación, no un diagnóstico. Ante la duda, que lo vea el médico o el fisio.'

// Estas zonas solo se ven por detrás; el resto, de frente.
const SOLO_ESPALDA = new Set(['Espalda', 'Lumbar', 'Glúteo', 'Isquios', 'Gemelo'])
export const vistaDeZona = (zona) => (SOLO_ESPALDA.has(zona) ? 'E' : 'F')

const ap = (t, n) => (n.length <= 4 ? ` ${t} `.includes(` ${n} `) : t.includes(n)) // alias cortos: palabra entera
export const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9ñ ]+/g, ' ').replace(/\s+/g, ' ').trim()

// Fases comunes de una readaptación (de menos a más exigente).
export const FASES_VUELTA = [
  '1. Proteger y calmar: reposo relativo, controlar dolor e hinchazón, mover lo que no duele.',
  '2. Recuperar movilidad y fuerza básica sin dolor.',
  '3. Carga progresiva: bici, carrera suave en línea recta, fuerza más exigente.',
  '4. Gesto de fútbol sala: aceleraciones, frenadas, cambios de dirección, saltos, golpeos.',
  '5. Trabajo con el grupo sin contacto y después con contacto, por tiempos limitados.',
  '6. Competición: minutos controlados y seguimiento los días siguientes.',
]
export const CRITERIOS_ALTA = [
  'Sin dolor al caminar, correr, saltar y frenar.',
  'Movilidad completa y fuerza parecida a la otra pierna o brazo (orientativo: al menos 90 %).',
  'Ha hecho sesiones completas con el grupo sin molestias al día siguiente.',
  'El fisio o el médico da el visto bueno.',
]
export const ALARMAS_GENERALES = [
  'Deformidad visible, o no puede apoyar o mover la zona.',
  'Hinchazón grande e inmediata, sobre todo en rodilla o tobillo.',
  'Hormigueo, pérdida de fuerza o sensibilidad.',
  'Golpe en la cabeza con mareo, vómitos, confusión o dolor de cabeza fuerte: sacar del juego y valoración médica el mismo día.',
  'Dolor que no mejora con los días o que despierta por la noche.',
]
export const PRIMEROS_AUXILIOS = 'Primeras horas (método PEACE & LOVE): proteger la zona, elevarla, evitar antiinflamatorios sin indicación médica, comprimir si hay hinchazón y explicar al jugador qué le pasa. Después, carga progresiva en cuanto el dolor lo permita, optimismo, buena circulación (ejercicio suave) y ejercicios de recuperación. Evitar masajes fuertes y estiramientos bruscos los primeros días en una rotura muscular.'

const e = (id, nombre, zona, tipo, alias, que, futsal, inicio, tiempos, alarma, prevencion) => ({ id, nombre, zona, tipo, alias: alias.split('|'), que, futsal, inicio, tiempos, alarma, prevencion })

export const CATALOGO = [
  // ── Muslo y cadera ──
  e('isquios-rotura', 'Rotura de isquiotibiales', 'Isquios', 'Rotura fibrilar', 'rotura isquio|rotura isquiotibial|rotura femoral|tiron isquio|tiron femoral|pinchazo isquio|rotura de isquios|rotura fibrilar isquio',
    'Rotura de fibras de los músculos de la parte de atrás del muslo. Suele notarse como un «pinchazo» o «tirón» al correr fuerte.',
    'Muy típica al acelerar, al frenar o al estirar la pierna para llegar a un balón. Aparece más con cansancio y poco calentamiento.',
    'Parar en el momento. Sin estirar ni masajear fuerte los primeros días. Valoración del fisio (a veces ecografía) para saber el grado.',
    'Grado I: 1-2 semanas · Grado II: 3-6 semanas · Grado III (rotura grande): 2-3 meses o más. Las recaídas son frecuentes si se vuelve pronto.',
    'Hematoma grande que baja por la pierna, no poder apoyar o dolor muy intenso: ir al médico.',
    'Trabajo de fuerza excéntrica de isquios (nórdicos), sprint controlado semanal y calentamiento específico.'),
  e('isquios-sobrecarga', 'Sobrecarga de isquiotibiales', 'Isquios', 'Sobrecarga muscular', 'sobrecarga isquio|molestia isquio|isquios cargados|isquio cargado|carga isquio|isquiotibial',
    'Músculo de atrás del muslo muy cargado o con molestia, sin rotura clara.',
    'Semanas con mucha carga, poca recuperación, partidos seguidos o cambio brusco de intensidad.',
    'Bajar la carga unos días, trabajo de movilidad y fuerza suave, vigilar si el dolor aumenta al correr.',
    'Normalmente 2-7 días si se atiende a tiempo. Si se ignora puede acabar en rotura.',
    'Si al acelerar aparece pinchazo agudo, tratarlo como posible rotura.',
    'Dosificar carga, dormir y comer bien, fuerza excéntrica.'),
  e('cuadriceps-rotura', 'Rotura de cuádriceps', 'Muslo', 'Rotura fibrilar', 'rotura cuadriceps|rotura recto femoral|tiron cuadriceps|rotura de cuadriceps|rotura muslo|rotura fibrilar muslo|cuadriceps',
    'Rotura de fibras en la parte delantera del muslo, normalmente el recto femoral.',
    'Frecuente al golpear con la pierna, en disparos fuertes y en arrancadas.',
    'Parar, compresión suave, valoración del fisio para el grado. Sin estiramientos fuertes al principio.',
    'Grado I: 1-3 semanas · Grado II: 4-8 semanas · Grado III: 3 meses o más.',
    'Bulto o hueco visible en el músculo, o imposibilidad de levantar la pierna estirada: médico.',
    'Fuerza de cuádriceps, flexibilidad y calentamiento antes de disparar o hacer sprints.'),
  e('muslo-contusion', 'Contusión en el muslo («tolondrón»)', 'Muslo', 'Contusión', 'contusion muslo|golpe muslo|tolondron|chichon muslo|rodillazo muslo|hematoma muslo|golpe en el muslo',
    'Golpe directo en el muslo que provoca hematoma y dolor al flexionar la rodilla.',
    'Choques, rodillazos y balonazos en el juego.',
    'Hielo breve y compresión en las primeras horas, mantener la rodilla algo doblada, no masajear la zona al principio.',
    'Leve: 2-7 días · Moderada: 1-3 semanas.',
    'Si el muslo se hincha mucho, está muy tenso o duele cada vez más, ir al médico (riesgo de complicaciones).',
    'Protección en lo posible y no forzar mientras haya hematoma.'),
  e('aductores', 'Lesión de aductores', 'Ingle', 'Sobrecarga muscular', 'aductor|aductores|distension aductor|rotura aductor|ingle|elongacion aductor|tiron ingle|adductor',
    'Músculos de la cara interna del muslo, junto a la ingle. Dolor al juntar las piernas o abrirlas.',
    'Una de las más típicas del fútbol sala: cambios de dirección, pases con el interior, entradas y aperturas de piernas.',
    'Reducir los gestos que duelen, valoración del fisio, fortalecimiento progresivo (copenhagen) cuando el dolor lo permita.',
    'Leve: 1-3 semanas · Moderada: 3-6 semanas. Tiende a repetirse.',
    'Dolor en la zona del pubis que va a más o que se nota en reposo: descartar pubalgia.',
    'Fuerza de aductores (ejercicio Copenhagen) y movilidad de cadera.'),
  e('pubalgia', 'Pubalgia', 'Ingle', 'Tendinitis', 'pubalgia|dolor pubis|osteitis pubis|dolor en el pubis|pubis',
    'Dolor persistente en la zona baja del abdomen y el pubis, que se nota al correr, chutar o toser.',
    'Muy frecuente en deportes con cambios de dirección, golpeos y mucha carga repetida.',
    'No es una lesión de «aguantar y seguir»: valoración médica/fisio y bajar la carga que la provoca.',
    'Varía mucho: de semanas a varios meses. Importante no acortar el proceso.',
    'Dolor que se alarga más de 2-3 semanas: consulta médica.',
    'Fuerza de abdomen y aductores, estabilidad de pelvis, evitar picos de carga.'),
  e('cadera-contusion', 'Contusión de cadera (golpe en la cresta ilíaca)', 'Cadera', 'Contusión', 'contusion cadera|golpe cadera|cresta iliaca|golpe en la cadera|cadera golpe',
    'Golpe en el hueso de la cadera, muy doloroso por tener poca protección.',
    'Caídas laterales y choques en la pista.',
    'Hielo breve, reposo relativo y protección con una almohadilla al volver.',
    '1-3 semanas según el hematoma.',
    'Dolor intenso al apoyar o caminar: descartar fractura.',
    'Protecciones y técnica de caída.'),
  e('psoas', 'Sobrecarga de psoas / flexor de cadera', 'Cadera', 'Sobrecarga muscular', 'psoas|flexor cadera|flexores de cadera|sobrecarga cadera|dolor cadera|dolor en la cadera|tendinitis cadera',
    'Dolor en la parte delantera de la cadera al levantar la rodilla o correr.',
    'Disparos repetidos, sprints y mucho trabajo abdominal o de flexores.',
    'Bajar carga, movilidad suave y fuerza progresiva con el fisio.',
    '1-4 semanas.',
    'Dolor profundo e intenso, cojera o dolor nocturno: médico.',
    'Fuerza de core y movilidad de cadera.'),
  e('gluteo', 'Contractura o sobrecarga de glúteo', 'Glúteo', 'Contractura', 'gluteo|contractura gluteo|piriforme|sobrecarga gluteo|dolor gluteo|dolor en el gluteo|ciatica',
    'Dolor o tensión en el glúteo, a veces con molestia que baja por la pierna (síndrome del piriforme).',
    'Mucha carga, poco descanso, estar sentado muchas horas y partidos seguidos.',
    'Calor suave, movilidad, descarga con el fisio y bajar la carga unos días.',
    '3-14 días.',
    'Hormigueo o pérdida de fuerza en la pierna: valoración médica.',
    'Fuerza de glúteo y movilidad de cadera.'),
  e('abdomen', 'Sobrecarga o contractura abdominal', 'Abdomen', 'Contractura', 'abdomen|abdominal|oblicuo|recto abdominal|sobrecarga abdominal|dolor abdomen|dolor abdominal|flato',
    'Molestia en los músculos de la barriga, que duele al girar el tronco, toser o hacer abdominales.',
    'Disparos, giros bruscos y trabajo de core excesivo.',
    'Reducir el trabajo abdominal, calor suave y movilidad.',
    '1-3 semanas.',
    'Dolor intenso, fiebre o bulto en la zona: médico.',
    'Dosificar el trabajo de core.'),
  // ── Rodilla ──
  e('lca', 'Rotura del ligamento cruzado anterior (LCA)', 'Rodilla', 'Esguince', 'lca|ligamento cruzado|cruzado anterior|rotura cruzado|cruzado|rotura de ligamento cruzado',
    'Rotura del ligamento principal que estabiliza la rodilla. Suele notarse un «crac», la rodilla se hincha y se siente inestable.',
    'Giros con el pie fijo en el suelo, frenadas y aterrizajes tras un salto.',
    'No apoyar ni forzar, hielo y compresión, y valoración médica urgente con resonancia.',
    'Con cirugía, 6-9 meses o más de readaptación. Es una lesión larga.',
    'Hinchazón inmediata, «crac» o sensación de que la rodilla «se va»: ir al médico el mismo día.',
    'Programas de fuerza y control neuromuscular (calentamientos tipo FIFA 11+), técnica de frenada y aterrizaje.'),
  e('menisco', 'Lesión de menisco', 'Rodilla', 'Otra', 'menisco|rotura menisco|menisco interno|menisco externo|lesion meniscal|rodilla bloqueada',
    'Daño en el «amortiguador» de la rodilla. Dolor en la línea de la articulación, a veces con bloqueo o chasquido.',
    'Giros con la rodilla flexionada y el pie apoyado.',
    'Reposo relativo, valoración médica y resonancia si hay bloqueo o hinchazón.',
    'Desde unas semanas (tratamiento conservador) hasta 3-4 meses si hay cirugía.',
    'Rodilla bloqueada que no estira del todo: médico.',
    'Fuerza de pierna y técnica de giros.'),
  e('lateral-rodilla', 'Esguince de ligamento lateral de rodilla', 'Rodilla', 'Esguince', 'ligamento lateral|lateral interno|lateral externo|esguince rodilla|esguince de rodilla|lcm|lcl',
    'Daño en los ligamentos de los lados de la rodilla, normalmente por un golpe o una torcedura.',
    'Contactos de lado a la rodilla y entradas.',
    'Reposo relativo, frío y valoración del fisio o médico para el grado.',
    'Grado I: 1-2 semanas · Grado II: 3-6 semanas · Grado III: 2-3 meses o más.',
    'Rodilla inestable o muy hinchada: médico.',
    'Fuerza y estabilidad de rodilla.'),
  e('rotuliano', 'Tendinitis rotuliana («rodilla del saltador»)', 'Rodilla', 'Tendinitis', 'tendinitis rotuliana|rotuliano|tendon rotuliano|rodilla saltador|tendinopatia rotuliana|dolor rodilla delante|tendinitis rodilla|tendinitis de rodilla',
    'Dolor justo debajo de la rótula, que aumenta al saltar, correr o bajar escaleras.',
    'Pista dura, saltos repetidos y muchas sesiones seguidas.',
    'Ajustar la carga (no parar del todo), fuerza isométrica y progresiva con el fisio.',
    'Semanas a meses si se cronifica; mejor atenderla pronto.',
    'Dolor en reposo o que se extiende: valoración médica.',
    'Fuerza de cuádriceps, gestión de saltos y calzado/superficie adecuados.'),
  e('femoropatelar', 'Dolor femoropatelar (dolor de rótula)', 'Rodilla', 'Sobrecarga muscular', 'femoropatelar|dolor rotula|dolor de rotula|condromalacia|rotula|dolor rodilla|dolor en la rodilla|molestia rodilla',
    'Dolor difuso delante o alrededor de la rótula, sobre todo al subir escaleras, sentarse mucho rato o hacer sentadillas.',
    'Sobrecarga en pista dura, crecimiento y desequilibrios de fuerza.',
    'Reducir lo que duele (saltos, sentadillas profundas), fortalecer cadera y cuádriceps con el fisio.',
    'Entre 3 y 12 semanas.',
    'Hinchazón o bloqueos: médico.',
    'Fuerza de glúteo y cuádriceps, calzado adecuado.'),
  // ── Pierna, tobillo y pie ──
  e('gemelo-rotura', 'Rotura de gemelo («pedrada»)', 'Gemelo', 'Rotura fibrilar', 'rotura gemelo|pedrada|pedrada gemelo|rotura fibrilar gemelo|rotura de gemelo|gemelo roto|rotura soleo|rotura de soleo',
    'Rotura de fibras en la pantorrilla. Se nota de golpe como una «pedrada» detrás de la pierna.',
    'Arrancadas, saltos y empujes fuertes con la punta del pie.',
    'Parar, talonera en el calzado para descargar, valoración del fisio.',
    'Grado I: 1-3 semanas · Grado II: 4-6 semanas · Grado III: 2-3 meses.',
    'Pierna muy hinchada, caliente y dolorosa sin golpe (posible trombosis): urgencias.',
    'Fuerza de gemelo y sóleo, movilidad del tobillo.'),
  e('gemelo-sobrecarga', 'Sobrecarga o contractura de gemelo', 'Gemelo', 'Sobrecarga muscular', 'sobrecarga gemelo|contractura gemelo|gemelo cargado|gemelo|soleo|pantorrilla|molestia gemelo|calambre gemelo',
    'Pantorrilla tensa o dolorida, sin rotura.',
    'Mucha carga, calzado cambiado, hidratación escasa y pista dura.',
    'Masaje suave, movilidad, bajar carga y vigilar.',
    '2-7 días.',
    'Dolor agudo súbito: tratar como rotura.',
    'Fuerza de gemelo, hidratación y recuperación.'),
  e('esguince-tobillo', 'Esguince de tobillo', 'Tobillo', 'Esguince', 'esguince tobillo|esguince de tobillo|torcedura tobillo|tobillo torcido|me torci el tobillo|tobillo|ligamento tobillo|inversion tobillo',
    'Torcedura del tobillo con daño en los ligamentos externos. La lesión más frecuente en el deporte.',
    'Pisar un pie rival, caídas tras saltos y cambios de dirección en la pista.',
    'Frío breve, compresión, elevar y apoyar según el dolor. Valoración del fisio; si no puede apoyar, radiografía.',
    'Grado I: 1-2 semanas · Grado II: 3-6 semanas · Grado III: 6-12 semanas.',
    'No poder dar 4 pasos, dolor en el hueso (maléolo) o deformidad: radiografía para descartar fractura.',
    'Trabajo de equilibrio (propiocepción), fuerza de peroneos y vendaje o tobillera tras un esguince.'),
  e('aquiles', 'Tendinopatía de Aquiles', 'Tobillo', 'Tendinitis', 'aquiles|tendon de aquiles|tendinitis aquiles|tendinopatia aquiles|talon dolor|tendinitis de aquiles',
    'Dolor en el tendón de detrás del tobillo, sobre todo por la mañana o al empezar a correr.',
    'Mucha carga repetida, saltos y cambios de calzado o superficie.',
    'Ajustar la carga, fuerza progresiva de gemelo (excéntrica/isométrica) con el fisio.',
    'Semanas a meses; mejor atenderla pronto.',
    'Un «latigazo» súbito con imposibilidad de ponerse de puntillas: posible rotura, urgencias.',
    'Fuerza de gemelo, aumentar la carga poco a poco.'),
  e('periostitis', 'Periostitis / dolor de espinilla', 'Espinilla', 'Sobrecarga muscular', 'periostitis|espinilla|tibia|dolor espinilla|dolor tibial|estres tibial|dolor en la tibia|shin splints',
    'Dolor a lo largo del borde interno de la tibia, que aparece al correr y mejora en reposo.',
    'Pista dura, subida brusca de carga o calzado inadecuado.',
    'Reducir impacto, bici o natación para mantener forma, valoración del fisio.',
    '2-6 semanas.',
    'Dolor muy localizado en un punto del hueso o en reposo: posible fractura por estrés, valoración médica.',
    'Subir la carga poco a poco, calzado adecuado y fuerza de pierna.'),
  e('fractura-estres', 'Fractura por estrés', 'Espinilla', 'Fractura', 'fractura estres|fractura por estres|fractura tibia|fractura peroné|fractura perone|fractura de estres',
    'Pequeña grieta en el hueso por sobrecarga repetida. Dolor en un punto concreto que va a más.',
    'Mucha carga sin descanso en pista dura.',
    'Dejar de cargar la zona y acudir a médico para radiografía o resonancia.',
    '6-12 semanas de reposo relativo y readaptación.',
    'Cualquier dolor muy localizado en un hueso que empeora con el impacto.',
    'Control de carga y vigilancia de la alimentación y el descanso.'),
  e('fascitis', 'Fascitis plantar', 'Pie', 'Tendinitis', 'fascitis|fascitis plantar|dolor planta|dolor talon|dolor en el talon|planta del pie|talalgia',
    'Dolor en la planta del pie cerca del talón, sobre todo con los primeros pasos de la mañana.',
    'Pista dura, calzado de suela fina y mucha carga repetida.',
    'Descarga, estiramientos suaves de gemelo y planta, plantillas si las recomienda el fisio.',
    'Semanas a meses.',
    'Dolor que no mejora en semanas: valoración médica.',
    'Calzado adecuado, fuerza del pie y gemelo.'),
  e('metatarsalgia', 'Metatarsalgia / dolor en el antepié', 'Pie', 'Sobrecarga muscular', 'metatarsalgia|metatarso|antepie|dolor delante del pie|dolor planta anterior|dolor en el pie|dolor pie',
    'Dolor en la zona de las «bolas» del pie, debajo de los dedos.',
    'Cambios de dirección sobre el antepié, calzado muy plano o ajustado.',
    'Reposo relativo y revisar el calzado.',
    '1-4 semanas.',
    'Dolor localizado en un hueso metatarsiano que no cede: radiografía (fractura por estrés).',
    'Calzado adecuado y plantillas si procede.'),
  e('pie-contusion', 'Contusión o fractura de dedos del pie', 'Pie', 'Contusión', 'contusion pie|golpe pie|dedo del pie|fractura dedo pie|pisoton|golpe en el pie|uña|metatarsiano|fractura metatarsiano',
    'Golpe o pisotón en el pie o los dedos, con hematoma y dolor.',
    'Pisotones y balonazos.',
    'Hielo breve, reposo relativo, vendaje de dedo compañero si es leve. Si no puede apoyar, radiografía.',
    'Contusión: 1-2 semanas · Fractura: 4-6 semanas.',
    'Deformidad o imposibilidad de apoyar: radiografía.',
    'Calzado ajustado y adecuado.'),
  // ── Espalda y cuello ──
  e('lumbalgia', 'Lumbalgia / contractura lumbar', 'Lumbar', 'Contractura', 'lumbalgia|contractura lumbar|lumbar|dolor lumbar|espalda baja|dolor de espalda baja|lumbago|me ha dado la espalda',
    'Dolor y tensión en la parte baja de la espalda.',
    'Muchas horas de viaje, sobrecarga de core débil y giros bruscos.',
    'Mantenerse activo en lo que no duele, calor suave y movilidad. Evitar reposo absoluto.',
    '3-14 días normalmente.',
    'Dolor que baja por la pierna con hormigueo o pérdida de fuerza, fiebre, o problemas para controlar la orina: médico urgente.',
    'Fuerza de core y glúteos, movilidad de cadera.'),
  e('espalda-alta', 'Contractura de espalda alta / dorsal', 'Espalda', 'Contractura', 'espalda alta|contractura dorsal|dorsal|dolor dorsal|contractura espalda|espalda',
    'Tensión en la zona de los omóplatos y la espalda alta.',
    'Postura, estrés, viajes en autobús y golpes.',
    'Calor, movilidad suave y masaje con el fisio.',
    '2-7 días.',
    'Dolor en el pecho, falta de aire o dolor que se extiende al brazo: urgencias.',
    'Movilidad dorsal y fuerza de espalda.'),
  e('cervical', 'Contractura cervical / de trapecio', 'Cuello', 'Contractura', 'cervical|cuello|trapecio|torticolis|contractura cuello|cervicalgia|contractura trapecio',
    'Dolor y rigidez en el cuello y la parte alta de los hombros.',
    'Mala postura, tensión, choques y dormir mal.',
    'Calor suave, movilidad sin forzar y descanso.',
    '2-7 días.',
    'Dolor tras un golpe fuerte o con hormigueo en brazos: médico.',
    'Movilidad de cuello y fuerza de trapecios.'),
  // ── Hombro, brazo y mano ──
  e('hombro-luxacion', 'Luxación de hombro', 'Hombro', 'Otra', 'luxacion hombro|hombro salido|hombro dislocado|luxacion de hombro|hombro luxado',
    'El hueso del brazo se sale de su sitio en el hombro. Dolor intenso y deformidad.',
    'Caídas con el brazo extendido y choques, sobre todo en porteros.',
    'No intentar «colocarlo»: inmovilizar el brazo y urgencias.',
    'Varias semanas de inmovilización y readaptación; recaídas posibles.',
    'Siempre urgencias.',
    'Fuerza de manguito rotador y estabilidad de hombro.'),
  e('acromioclavicular', 'Esguince acromioclavicular (golpe en el hombro)', 'Hombro', 'Esguince', 'acromioclavicular|acromio|hombro caida|golpe hombro|caida hombro|esguince hombro|esguince de hombro|clavicula',
    'Daño en la unión entre la clavícula y el hombro, típico tras caerse sobre el hombro.',
    'Caídas laterales y choques en la pista.',
    'Cabestrillo unos días, frío y valoración médica/fisio (a veces radiografía).',
    'Leve: 1-3 semanas · Grave: 6-12 semanas.',
    'Bulto en el hombro o dolor intenso: radiografía.',
    'Técnica de caída y fuerza de hombro.'),
  e('manguito', 'Tendinopatía del hombro (manguito rotador)', 'Hombro', 'Tendinitis', 'manguito|tendinitis hombro|dolor hombro|dolor en el hombro|hombro doloroso|tendinopatia hombro|manguito rotador',
    'Dolor en el hombro al elevar el brazo o hacer movimientos por encima de la cabeza.',
    'Muy típico del portero: despejes, saques y estiradas repetidas.',
    'Bajar los movimientos que duelen, fuerza progresiva del manguito con el fisio.',
    '4-12 semanas.',
    'Dolor nocturno intenso o pérdida de fuerza para elevar el brazo: médico.',
    'Fuerza del manguito y control de la carga de porteros.'),
  e('epicondilitis', 'Epicondilitis o dolor de codo', 'Codo', 'Tendinitis', 'epicondilitis|codo de tenista|codo|dolor codo|dolor en el codo|tendinitis codo|epitrocleitis|codo golfista',
    'Dolor en el lateral o interior del codo, que aumenta al agarrar objetos o girar la muñeca.',
    'Porteros y sobrecarga de antebrazo.',
    'Bajar la carga y fuerza progresiva con el fisio.',
    '4-12 semanas, a veces más.',
    'Dolor que no mejora en semanas: valoración.',
    'Fuerza de antebrazo y técnica.'),
  e('mano-esguince', 'Esguince de dedo o muñeca (portero)', 'Mano', 'Esguince', 'dedo|esguince dedo|esguince de dedo|dedo del portero|muñeca|muneca|esguince muñeca|mano|esguince de muñeca|mano portero|dedo portero|dedo hinchado|dedo luxado',
    'Torcedura de dedos o muñeca por un balonazo o una caída.',
    'Muy típico del portero por balones, estiradas y choques.',
    'Frío breve, inmovilizar con vendaje de dedo vecino o férula, valoración si hay deformidad.',
    '1-4 semanas según el grado.',
    'Deformidad, dedo que no se mueve o hinchazón importante: radiografía.',
    'Guantes y vendajes adecuados; técnica de bloqueo.'),
  e('mano-fractura', 'Fractura de dedo, mano o muñeca', 'Mano', 'Fractura', 'fractura mano|fractura dedo|fractura muñeca|escafoides|fractura de mano|metacarpiano|fractura de muñeca',
    'Rotura de un hueso de la mano o la muñeca. Dolor muy localizado e hinchazón.',
    'Caídas sobre la mano y balonazos de cerca.',
    'Inmovilizar y radiografía.',
    '4-8 semanas, a veces con férula o escayola.',
    'Siempre valoración médica.',
    'Protección en lo posible.'),
  // ── Cabeza, tronco y golpes ──
  e('conmocion', 'Conmoción cerebral (golpe en la cabeza)', 'Cabeza', 'Contusión', 'conmocion|golpe cabeza|golpe en la cabeza|traumatismo craneal|cabeza|conmocion cerebral|cabezazo|mareo golpe',
    'Golpe en la cabeza con posibles mareos, dolor de cabeza, confusión o náuseas.',
    'Choques de cabeza y caídas.',
    'Sacar del juego de inmediato, no dejarlo solo y valoración médica el mismo día.',
    'Vuelta gradual solo con alta médica; nunca el mismo día.',
    'Cualquier pérdida de conocimiento, vómitos, confusión o dolor de cabeza fuerte: urgencias.',
    'Protocolo claro de «ante la duda, fuera».'),
  e('nariz', 'Golpe o fractura de nariz', 'Cabeza', 'Fractura', 'nariz|fractura nariz|rotura nariz|golpe nariz|herida cabeza|ceja|herida ceja|diente|boca',
    'Golpe en la cara con sangrado, hinchazón o posible hueso roto.',
    'Choques y codazos involuntarios.',
    'Controlar el sangrado, frío y valoración médica si hay deformidad o dificultad para respirar.',
    '2-4 semanas según el caso.',
    'Deformidad, dificultad para respirar o visión doble: urgencias.',
    'Protector facial si procede.'),
  e('costillas', 'Contusión o fractura de costilla', 'Pecho', 'Contusión', 'costilla|costillas|golpe costilla|golpe pecho|pecho|fractura costilla|dolor costal|costal',
    'Golpe en el costado o el pecho que duele al respirar hondo, toser o girar el tronco.',
    'Choques y rodillazos.',
    'Reposo relativo, analgesia pautada por el médico y respiración profunda suave. Radiografía si el dolor es intenso.',
    '2-6 semanas.',
    'Falta de aire, dolor intenso al respirar o tos con sangre: urgencias.',
    'Protección en deportes de contacto.'),
]

// Palabras que señalan una zona cuando no hay una lesión concreta en el catálogo.
const SINONIMOS_ZONA = {
  Cabeza: ['cabeza', 'craneo', 'nariz', 'cara', 'ceja', 'conmocion'],
  Cuello: ['cuello', 'cervical', 'trapecio'],
  Hombro: ['hombro', 'clavicula', 'manguito', 'acromio'],
  Pecho: ['pecho', 'costilla', 'pectoral', 'esternon'],
  Brazo: ['brazo', 'biceps', 'triceps'],
  Codo: ['codo', 'epicondilitis'],
  Antebrazo: ['antebrazo'],
  Mano: ['mano', 'dedo', 'muñeca', 'muneca', 'escafoides'],
  Abdomen: ['abdomen', 'abdominal', 'oblicuo', 'barriga'],
  Espalda: ['espalda alta', 'dorsal', 'espalda'],
  Lumbar: ['lumbar', 'lumbalgia', 'espalda baja'],
  Cadera: ['cadera', 'psoas'],
  Ingle: ['ingle', 'aductor', 'aductores', 'pubis', 'pubalgia'],
  Glúteo: ['gluteo', 'piriforme'],
  Muslo: ['muslo', 'cuadriceps', 'cuadricep'],
  Isquios: ['isquio', 'isquios', 'isquiotibial', 'isquiotibiales', 'femoral'],
  Rodilla: ['rodilla', 'menisco', 'rotula', 'rotuliano', 'ligamento cruzado', 'cruzado', 'lca'],
  Espinilla: ['espinilla', 'tibia', 'periostitis', 'perone'],
  Gemelo: ['gemelo', 'gemelos', 'soleo', 'pantorrilla'],
  Tobillo: ['tobillo', 'aquiles'],
  Pie: ['pie', 'planta', 'talon', 'metatarso', 'fascitis'],
}

export function detectarLado(texto) {
  const t = ` ${norm(texto)} `
  if (/ (izquierd[oa]|izq|izda|izqdo|left) /.test(t)) return 'Izquierdo'
  if (/ (derech[oa]|dcho|dcha|der|right) /.test(t)) return 'Derecho'
  return ''
}

// Zona deducida de un texto libre (por la palabra más larga que coincida).
export function detectarZona(texto) {
  const t = ` ${norm(texto)} `
  let mejor = null
  for (const zona of ZONAS_CUERPO) {
    for (const w of SINONIMOS_ZONA[zona] || []) {
      if (t.includes(` ${norm(w)} `) || t.includes(` ${norm(w)}s `)) if (!mejor || w.length > mejor.len) mejor = { zona, len: w.length }
    }
  }
  return mejor?.zona || ''
}

// Lesiones del catálogo que encajan con lo escrito, de mejor a peor.
export function buscarLesiones(texto, max = 5) {
  const t = norm(texto)
  if (t.length < 3) return []
  const palabras = t.split(' ').filter((w) => w.length > 2)
  return CATALOGO.map((x) => {
    let score = 0
    for (const a of x.alias) { const n = norm(a); if (ap(t, n)) score = Math.max(score, 100 + n.length); else if (n.includes(t)) score = Math.max(score, 60 + t.length) }
    if (norm(x.nombre).includes(t)) score = Math.max(score, 70 + t.length)
    if (t.includes(norm(x.nombre))) score = 300 // el nombre completo de la ficha gana a cualquier alias
    if (!score) { const hay = norm(`${x.nombre} ${x.alias.join(' ')}`); const n = palabras.filter((w) => hay.includes(w)).length; if (n && n === palabras.length) score = 20 + n }
    return { x, score }
  }).filter((r) => r.score).sort((a, b) => b.score - a.score).slice(0, max).map((r) => r.x)
}

export const lesionesTipicasDeZona = (zona) => CATALOGO.filter((x) => x.zona === zona)
export const fichaPorId = (id) => CATALOGO.find((x) => x.id === id) || null
// La ficha que corresponde a una lesión guardada: por id exacto o, si no, por su nombre.
export const fichaDeLesion = (i) => (i?.fichaId && fichaPorId(i.fichaId)) || buscarLesiones(i?.nombre || '', 1)[0] || null

// Punto central de una zona en su vista, listo para dibujar la marca.
export function puntoDeZona(zona, lado) {
  const v = vistaDeZona(zona)
  const lista = v === 'E' ? ESPALDA : FRENTE
  const r = lista.find((g) => g.zona === zona && (!lado || !g.lado || g.lado === lado)) || lista.find((g) => g.zona === zona)
  return r ? { v, x: r.c[0], y: r.c[1] } : null
}

// De un texto escrito a lo que se rellena en el formulario.
// `fuerte` indica que hay una lesión del catálogo claramente identificada.
export function interpretarNombre(texto) {
  const lado = detectarLado(texto)
  const [ficha] = buscarLesiones(texto, 1)
  const clara = ficha && ficha.alias.some((a) => ap(norm(texto), norm(a)))
  const zona = (clara && ficha.zona) || detectarZona(texto)
  if (!zona) return null
  return { zona, lado, tipo: clara ? ficha.tipo : null, fichaId: clara ? ficha.id : null, punto: puntoDeZona(zona, lado) }
}

// Prompt para la IA externa: explicado para alguien sin formación sanitaria.
export function promptLesion({ lesion, jugador, equipo, hoy }) {
  const ficha = fichaDeLesion(lesion)
  const L = []
  L.push(`Actúa como fisioterapeuta deportivo con experiencia en fútbol sala${equipo ? ` (${equipo})` : ''}. Soy el entrenador y NO tengo formación sanitaria: explícamelo con palabras sencillas, sin tecnicismos (o explicando cada uno) y sin diagnosticar. Si algo requiere médico, dímelo claramente.`)
  L.push('', '## La lesión')
  L.push(`- Jugador: ${jugador?.nombre || 'sin indicar'}${jugador?.posicion ? ` (${jugador.posicion})` : ''}`)
  L.push(`- Lesión: ${lesion.nombre || lesion.tipo || 'sin nombre'}`)
  L.push(`- Zona: ${[lesion.zona, lesion.lado && lesion.lado.toLowerCase()].filter(Boolean).join(' ')}${lesion.tipo ? ` · tipo: ${lesion.tipo}` : ''}`)
  if (lesion.fechaLesion) L.push(`- Fecha de la lesión: ${lesion.fechaLesion}${hoy ? ` (hoy es ${hoy})` : ''}`)
  L.push(`- Estado actual: ${lesion.estado || 'Activa'}${lesion.fechaAltaEstimada ? ` · alta estimada ${lesion.fechaAltaEstimada}` : ''}`)
  if (lesion.notas?.trim()) L.push(`- Notas del cuerpo técnico: ${lesion.notas.trim()}`)
  if (ficha) {
    L.push('', '## Información de referencia que tengo en mi aplicación (contrástala, corrígela si es necesario)')
    L.push(`- Qué es: ${ficha.que}`, `- En fútbol sala: ${ficha.futsal}`, `- Primeras medidas: ${ficha.inicio}`, `- Tiempos orientativos: ${ficha.tiempos}`, `- Señales de alarma: ${ficha.alarma}`)
  }
  L.push('', '## Lo que necesito saber')
  L.push('1. Explicación sencilla de qué es y por qué suele pasar.')
  L.push('2. Qué debo hacer yo y qué NO debo hacer estos primeros días.')
  L.push('3. Señales de alarma ante las que debo llevarlo al médico.')
  L.push('4. Plan de vuelta por fases hasta el alta, con criterios claros para pasar de fase y qué puede hacer en los entrenos mientras tanto.')
  L.push('5. Qué preguntas debería hacerle al fisio o al médico.')
  L.push('', 'Responde en español, en listas cortas. Si te falta un dato importante, pregúntamelo antes de suponerlo.')
  return L.join('\n')
}
