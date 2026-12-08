# Fórmulas y supuestos

| Medida | Cálculo y población |
| --- | --- |
| Coste de torneo | Buy-in total por entrada × (1 + reentradas) + add-ons totales. La comisión es un desglose del buy-in registrado. |
| Premio | Premio principal + bounties + otros premios. Se calcula en torneos cerrados. |
| Neto de torneo | Premio − coste. Es desconocido mientras esté pendiente. |
| Capital disponible | Capital inicial + resultados confirmados + depósitos − retiros + bonos + rakeback − coste de torneos abiertos. Excluye históricos archivados y registros de otras actividades. |
| Saldo sobre la reserva | Capital disponible − reserva configurada. El saldo utilizable mostrado se limita a cero por abajo. |
| Beneficio | Resultado de cash y torneos cerrados + bonos + rakeback. Excluye depósitos y retiros. |
| ROI de torneos | (Premios − costes) ÷ costes de torneos cerrados. Se omite si el coste es cero. |
| ABI | Total de buy-ins de torneos cerrados ÷ entradas en esos torneos. Los add-ons se incluyen en inversión, no en ABI. |
| ITM ordinario | Torneos cerrados con premio principal positivo ÷ torneos cerrados con premio principal registrado. Se muestra aparte la proporción con cualquier premio. Un casillero vacío en un torneo marcado como cerrado cuenta como cero. |
| Posición relativa | (Participantes − posición) ÷ (participantes − 1), cuando se conocen ambas cifras y hay más de un participante. |
| Drawdown máximo diario | Mayor diferencia entre el pico acumulado y un cierre posterior. Usa el neto por fecha de los torneos cerrados seleccionados y parte de cero. |
| Tiempo de póker | Unión de intervalos de sesiones cerradas dentro del periodo. Las pausas exactas del cronómetro quedan fuera. Al registrar una pausa manual, la app descuenta sus minutos al final del intervalo por falta de marcas precisas. |
| Exposición | Coste de la combinación ÷ bankroll del escenario. Saldo hipotético = bankroll − coste. Se omite la proporción con denominador no positivo. |
| Equivalente MXN | Capital USD × cotización MXN por USD. Es una referencia fechada. |
| Pot odds | Call ÷ (bote actual con apuesta rival + call). |
| EV del call frente a foldear | Equity × bote final − call. Equity significa proporción esperada del bote. Se supone showdown, sin apuestas futuras, rake adicional ni ICM. |

Los periodos se calculan en Ciudad de México y el inicio semanal es el lunes. Se muestra el número de registros utilizados y la UI distingue torneos abiertos de resultados cerrados. No se estima ROI histórico a partir de pérdidas ni BB/100 a partir de horas.

## Cálculos de 0.2

- **Serie financiera.** El inicio de un periodo hereda aportaciones, retiros y demás cambios de saldo anteriores. Cada salto es el cambio neto del día, con los mismos supuestos del saldo disponible. Los registros sin fecha impiden graficar el saldo histórico completo. Los periodos se expresan en días de CDMX.
- **Beneficio por hora.** Neto de cash registrado y torneos cerrados vinculados a sesiones cerradas ÷ unión temporal de esas sesiones. Un torneo pendiente vinculado deja el indicador sin calcular. No se suman horas simultáneas ni se incluyen bonos o movimientos.
- **Evaluación de Hold’em.** Ordena categorías y usa desempates lexicográficos hasta cinco cartas. Trata el as bajo en A-2-3-4-5. Una mano de siete cartas usa su mejor subconjunto de cinco. La escala interna codifica la categoría y hasta cinco componentes de desempate en base 15.
- **Combinatoria.** C(n,k) cuenta subconjuntos sin orden. Para analizar equity se retiran cartas propias, comunitarias y de la combinación rival. Se excluyen combinaciones rivales incompatibles con las cartas conocidas y luego se normalizan sus pesos.
- **Equity heads-up.** Victorias + ½ de los empates, ponderado y dividido por la masa total. Se enumeran todos los tableros posibles si el coste es de hasta 24,000 evaluaciones. Por encima se muestrean 4,000 iteraciones por defecto y se muestra 1.96 × error estándar aproximado, con observaciones 0, ½ o 1. Este intervalo describe variabilidad del muestreo y depende del rango ingresado.
- **Outs inmediatos.** Con un rival conocido y yendo detrás en flop o turn, enumera cartas de la próxima calle que te ponen estrictamente por delante. El dato de flop admite cambios posteriores.
- **SPR.** Stack efectivo ÷ bote positivo. Usa la misma unidad en ambos campos.
- **Botes secundarios.** Cada nivel de contribución genera un tramo con quienes lo cubren. Los retirados siguen financiando el bote, pero no compiten por él. Un tramo de un solo contribuyente se muestra como no igualado. En showdown solo se nombran ganadores cuando constan las cartas necesarias, o si queda un solo jugador.
- **ICM.** Para cada posición, la probabilidad condicional de cada jugador es su stack dividido entre las fichas de los jugadores restantes. El algoritmo recorre los órdenes posibles y pondera los premios. Admite dos a nueve jugadores y no modela ventaja posicional, habilidad, bounties o apuestas futuras.

Referencias: Michael Acevedo, *Modern Poker Theory*, «Pot Odds and Outs», «Stack to Pot Ratio (SPR)» y «The Independent Chip Model (ICM)», en el PDF proporcionado. Se verificó la regla de las mejores cinco cartas en [PokerStars](https://www.pokerstars.com/poker/games/rules/hand-rankings/). El contenido y los ejercicios de Diego son originales.

## Verificación 0.4

- **Evolución del bankroll.** Capital inicial más los movimientos anteriores al periodo. Cada día fechado suma liquidaciones, movimientos y cambios de exposición según los datos vigentes. Los datos sin fecha quedan fuera de la serie con aviso de historial parcial. Las dos series usan escalones y máximos y mínimos de los cierres diarios incluidos el valor inicial.
- **Beneficio de juego.** Suma resultados de cash y resultados confirmados de torneos. Excluye capital inicial, depósitos, retiros, bonos, rakeback y reservas por torneos abiertos. El beneficio contable anterior puede incluir bonos y rakeback.
- **Decisión retrospectiva.** Coste de pagar = menor entre la diferencia por igualar y las fichas del héroe. El bote disputable limita la contribución de cada asiento al total que el héroe habría comprometido después del call. El SPR usa stack efectivo y bote al comienzo de la calle cuando hay dos jugadores activos en ese momento. Se usan las cartas propias y el tramo del tablero visible en la calle seleccionada.
- **Supuesto rival.** Cada clase seleccionada aporta 6 combinaciones de un par, 4 suited o 12 offsuit antes de bloqueadores. El peso se aplica por combinación. Con AA seleccionado y dos ases propios quedan una combinación compatible y cinco bloqueadas. Una mano rival fija permite contar los outs inmediatos.
- **Casos calculados a mano.** AA contra KK sobre 2♠ 5♣ 7♦ 9♥ gana en 42 de los 44 rivers. A♠ K♠ contra Q♥ Q♦ sobre Q♠ 8♠ 3♣ 2♦ tiene siete cartas que lo ponen por delante. En una mesa con escalera real, todo rival compatible empata. También se verifican la rueda, los pesos, los bloqueadores, la conservación de premios ICM, SPR, EV, botes secundarios y cartas duplicadas.
- **Enumeración y muestreo.** Se conservan los algoritmos del motor 0.3. Los cálculos de equity se ejecutan en un worker. En Replay puedes pedir 1,000, 4,000 o 12,000 iteraciones si la enumeración supera el umbral. El error mostrado es muestral y aproximado. El resultado depende de los supuestos. La equity integrada se limita a heads-up y el EV del call supone llegar al showdown sin apuestas futuras ni ajustes por ICM.

## Historial 0.5

- Cada fila aporta al saldo su efecto monetario en centavos. Un torneo pendiente aporta su coste negativo. Al cerrarlo, su aporte pasa a premio total menos coste. El cambio reemplaza el aporte anterior y evita cobrar dos veces la entrada.
- El beneficio de juego suma resultados de cash y torneos cerrados. El resultado financiero suma, además, bonificaciones y rakeback. Los depósitos y retiros solo modifican el saldo.
- Los importes confirmados anteriores al periodo forman la apertura. Los puntos siguientes acumulan cada operación horaria conocida o el grupo mínimo que puede ordenarse de forma verificable. En días con horas faltantes solo se afirma el cierre. Las operaciones con la misma hora se agregan y cada registro se conserva en el detalle.
- Las fechas y horas efectivas se expresan en Ciudad de México. Una sesión cash usa su fin. Un torneo cerrado usa el día de resultado si se registró explícitamente y, en su ausencia, el día del torneo. Los segmentos rectos unen observaciones con separación uniforme. El eje horizontal identifica su orden y fecha, sin estimar el saldo entre puntos ni representar minutos a escala.

## Rendimiento de torneos 0.6

- El primer punto es cero. Cada torneo confirmado aporta premio ordinario más bounties y demás premios, menos buy-in por entrada, reentradas y add-ons. La secuencia admite torneos sin hora y no utiliza operaciones de bankroll.
- Los días se ordenan por fecha efectiva de resultado, con el día del torneo como respaldo. Dentro de un día, se preserva el orden relativo de las horas conocidas. Donde falta hora se utiliza el orden de alta verificable o un ID estable, según disponibilidad. El orden asignado manualmente tiene prioridad en ese día. Cambiar una nota o un importe no modifica la hora original. La vista diaria suma el neto de cada fecha con el mismo origen en cero.
- Posición relativa = posición ÷ field. Rivales superados = (field − posición) ÷ (field − 1). El segundo cálculo exige un field de al menos dos. Se omiten posiciones inválidas. El porcentaje de victorias usa torneos con posición válida. El porcentaje de mesas finales usa los resultados con confirmación explícita positiva o negativa.
- Los intervalos de posición relativa son (0%, 1%], (1%, 5%], (5%, 10%], (10%, 25%], (25%, 50%] y (50%, 100%]. Las frecuencias de top son acumulativas. El drawdown es la mayor caída entre un máximo acumulado anterior y un punto posterior de la secuencia.

## Importación de prueba 0.7

- El buy-in de la muestra suma 92 centavos de entrada y 8 de comisión. Dos entradas cuestan $2.00 e incluyen $0.16 de comisión. El premio individual es $0.00. El neto en efectivo es −$2.00 y el ROI en efectivo, −100%.
- Posición relativa = 80 ÷ 494 = 16.19%. Rivales superados = (494 − 80) ÷ (494 − 1) = 83.98%. El resultado se contabiliza como un torneo y dos entradas.
- El premio individual se toma de las líneas que identifican al jugador o resumen sus cobros. Se ignora la bolsa global. T$, tickets y premios no monetarios se conservan con su clasificación original y no incrementan el saldo USD. Un premio en otra moneda requiere un importe USD confirmado para poder calcular el neto en dólares.

## Organización personal en 0.8

El tiempo planificado suma la duración de las ocurrencias del periodo. El tiempo realizado suma los minutos registrados explícitamente. Completar con un toque mantiene la duración real desconocida. Una ocurrencia trasladada se cuenta en su fecha de destino, incluso si otra repetición de la misma serie coincide allí. El cronómetro de póker conserva su método de unión de intervalos. El perfil y las plantillas no alimentan las series financieras.

## Coach y evolución

Cada fase almacena vencimiento absoluto y duración restante al pausar. La lectura resta el instante actual del vencimiento y acota el resultado entre cero y la duración restante. Una fase terminada nunca acumula minutos adicionales por una pestaña suspendida. Se separan fases activas y descansos. Agenda usa los minutos enteros confirmados y la fecha de origen de la ocurrencia vinculada. El esfuerzo y las repeticiones son autorregistros opcionales.

La media de peso toma primero la media de cada fecha con datos y después la de las fechas en la ventana. La comparación resta la media de los siete días anteriores a la de los últimos siete. Los días sin medición quedan fuera. La frecuencia cuenta fechas distintas con actividad confirmada positiva. Las series de póker conservan sus definiciones previas.
