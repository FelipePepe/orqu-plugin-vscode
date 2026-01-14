# Casos de Uso - Multi-LLM Orchestration PoC

Este documento contiene ejemplos reales para probar cada patrón de orquestación.

---

## Comandos Básicos

### Ayuda (`/help`)

Muestra información de uso del chat participant:

```
@orqu /help
```

**Salida esperada:**
```
**ORQU Chat Participant**

Multi-LLM orchestration for enhanced AI responses.

**Commands:**
- `/help` — Show this message
- `/version` — Show the extension version
- `/config` — Configure API keys (OpenAI, Anthropic)
- `/models` — View available models and role recommendations
- `/chain` — Chain of Thought: Plan → Execute → Review
- `/debate` — Debate: Propose ↔ Critique → Synthesize
- `/moe` — Mixture of Experts: Route → Experts → Aggregate
- `/refine` — Self-Refinement: Generate → Review → Iterate

**Example:**
@orqu /chain

Then follow the wizard to describe your task and select models.
```

---

### Versión (`/version`)

Muestra la versión actual de la extensión:

```
@orqu /version
```

**Salida esperada:**
```
ORQU version 0.1.0
```

---

## Configuración Inicial

Antes de probar los patrones, configura las API keys:

```
@orqu /config
```

1. Selecciona "Configurar API Key de OpenAI" → Introduce tu key `sk-...`
2. Selecciona "Configurar API Key de Anthropic" → Introduce tu key `sk-ant-...`

Para verificar la configuración:
```
@orqu /models
```

---

## 1. Chain of Thought (`/chain`)

**Patrón:** Planificador → Ejecutor → Revisor

### Caso 1.1: Crear una API REST

```
@orqu /chain
```

**Tarea a introducir:**
> Crea una API REST en TypeScript con Express que gestione una lista de tareas (TODO). 
> Debe tener endpoints para: listar todas, crear, actualizar estado, y eliminar.
> Incluye validación de datos y manejo de errores.

**Modelos recomendados:**
- Planificador: Claude Sonnet 4.5 (descompone la arquitectura)
- Ejecutor: Claude Sonnet 4.5 (genera el código)
- Revisor: GPT-5.2 (valida calidad y seguridad)

**Qué esperar:**
1. Plan con estructura de archivos, endpoints, y tipos
2. Código completo con rutas, controladores, y tipos TypeScript
3. Revisión con sugerencias de mejora y validación

---

### Caso 1.2: Refactorizar código legacy

```
@orqu /chain
```

**Tarea a introducir:**
> Refactoriza esta función para que sea más legible y testeable:
> ```javascript
> function processData(d) {
>   var r = [];
>   for (var i = 0; i < d.length; i++) {
>     if (d[i].active == true && d[i].age > 18) {
>       r.push({name: d[i].name.toUpperCase(), age: d[i].age, status: 'valid'});
>     }
>   }
>   return r.sort(function(a,b) { return a.age - b.age; });
> }
> ```

**Qué esperar:**
1. Plan de refactorización (tipado, funciones puras, inmutabilidad)
2. Código TypeScript moderno con tipos, filter/map, arrow functions
3. Revisión de la mejora y sugerencias adicionales

---

### Caso 1.3: Diseñar schema de base de datos

```
@orqu /chain
```

**Tarea a introducir:**
> Diseña el schema de base de datos PostgreSQL para una aplicación de 
> e-commerce con: usuarios, productos, categorías, carrito de compras, 
> pedidos y reviews. Incluye índices y relaciones.

**Qué esperar:**
1. Plan con entidades, relaciones y consideraciones
2. SQL completo con CREATE TABLE, índices, y constraints
3. Revisión de normalización, rendimiento y mejoras

---

## 2. Debate/Adversarial (`/debate`)

**Patrón:** Propuesta ↔ Crítica → Síntesis

### Caso 2.1: Elegir arquitectura frontend

```
@orqu /debate
```

**Tarea a introducir:**
> ¿Qué framework frontend debería usar para una aplicación de dashboard 
> empresarial con gráficos en tiempo real, tablas editables, y autenticación?
> Considera: React, Vue, Svelte, o Angular.

**Modelos recomendados:**
- Ejecutor: Claude Sonnet 4.5 (propone solución)
- Crítico: GPT-5.2 (encuentra problemas)
- Sintetizador: Claude Sonnet 4.5 (combina perspectivas)

**Qué esperar:**
1. Propuesta argumentada con un framework
2. Crítica con contraargumentos y problemas potenciales
3. Síntesis balanceada con recomendación final

---

### Caso 2.2: Revisar diseño de API

```
@orqu /debate
```

**Tarea a introducir:**
> Evalúa este diseño de API para un servicio de notificaciones:
> ```
> POST /notifications/send
> Body: { userId, message, type, priority }
> 
> GET /notifications/user/{userId}
> GET /notifications/{id}
> DELETE /notifications/{id}
> PUT /notifications/{id}/read
> ```
> ¿Es un buen diseño REST? ¿Qué mejorarías?

**Qué esperar:**
1. Análisis inicial del diseño
2. Crítica con problemas de REST, escalabilidad, naming
3. Diseño mejorado con las mejores prácticas

---

### Caso 2.3: Estrategia de testing

```
@orqu /debate
```

**Tarea a introducir:**
> Para una aplicación Node.js de procesamiento de pagos, ¿qué estrategia 
> de testing recomendarías? Considera: unit tests, integration tests, 
> E2E tests, contract tests, y mutation testing. ¿En qué proporción?

**Qué esperar:**
1. Propuesta de pirámide de testing
2. Crítica sobre gaps, costes, y mantenibilidad
3. Estrategia final balanceada

---

## 3. Mixture of Experts (`/moe`)

**Patrón:** Router → Expertos Especializados → Agregador

### Caso 3.1: Implementar feature completa

```
@orqu /moe
```

**Tarea a introducir:**
> Implementa un sistema de autenticación con JWT para una API Express.
> Necesito: registro de usuarios, login, refresh tokens, middleware de 
> protección de rutas, y logout. Incluye tests y documentación.

**Modelos recomendados:**
- Router: GPT-5.2 (clasifica qué expertos necesita)
- Ejecutor: Claude Sonnet 4.5 (expertos en code/testing/docs)
- Sintetizador: Claude Sonnet 4.5 (combina resultados)

**Qué esperar:**
1. Router identifica: código, testing, documentación
2. Experto de código: implementación completa
3. Experto de testing: tests unitarios y de integración
4. Experto de docs: documentación de API
5. Síntesis: todo integrado coherentemente

---

### Caso 3.2: Analizar problema de rendimiento

```
@orqu /moe
```

**Tarea a introducir:**
> Mi API Node.js tiene latencias altas (>2s) en el endpoint de búsqueda.
> La query es:
> ```sql
> SELECT * FROM products 
> WHERE name LIKE '%search%' 
> OR description LIKE '%search%'
> ORDER BY created_at DESC
> LIMIT 20;
> ```
> La tabla tiene 1M de registros. ¿Cómo lo optimizo?

**Qué esperar:**
1. Router identifica: arquitectura + código
2. Experto de arquitectura: índices, caching, full-text search
3. Experto de código: implementación optimizada
4. Síntesis: plan de acción completo

---

### Caso 3.3: Crear microservicio

```
@orqu /moe
```

**Tarea a introducir:**
> Diseña e implementa un microservicio de envío de emails con:
> - Cola de mensajes (Redis/RabbitMQ)
> - Templates con Handlebars
> - Soporte para adjuntos
> - Retry con exponential backoff
> - Métricas y logging

**Qué esperar:**
1. Expertos de arquitectura, código, y documentación
2. Diseño del sistema + código + docs de operación
3. Solución integrada lista para producción

---

## 4. Self-Refinement (`/refine`)

**Patrón:** Generar → Revisar → Iterar (hasta calidad ≥7/10)

### Caso 4.1: Escribir función compleja

```
@orqu /refine
```

**Tarea a introducir:**
> Escribe una función TypeScript que valide números de tarjeta de crédito.
> Debe: validar formato, aplicar algoritmo de Luhn, identificar el tipo 
> de tarjeta (Visa, Mastercard, Amex), y retornar un objeto tipado con 
> el resultado de la validación.

**Modelos recomendados:**
- Ejecutor: Claude Sonnet 4.5 (genera código)
- Revisor: GPT-5.2 (evalúa calidad)

**Qué esperar:**
1. Primera versión funcional
2. Revisión con puntuación y feedback específico
3. Versión mejorada (si score < 7)
4. Iteraciones hasta alcanzar calidad

---

### Caso 4.2: Documentar código existente

```
@orqu /refine
```

**Tarea a introducir:**
> Genera documentación JSDoc completa para esta clase:
> ```typescript
> class EventEmitter<T extends Record<string, unknown[]>> {
>   private listeners = new Map<keyof T, Set<(...args: unknown[]) => void>>();
>   
>   on<K extends keyof T>(event: K, fn: (...args: T[K]) => void) {
>     if (!this.listeners.has(event)) this.listeners.set(event, new Set());
>     this.listeners.get(event)!.add(fn as (...args: unknown[]) => void);
>     return () => this.off(event, fn);
>   }
>   
>   off<K extends keyof T>(event: K, fn: (...args: T[K]) => void) {
>     this.listeners.get(event)?.delete(fn as (...args: unknown[]) => void);
>   }
>   
>   emit<K extends keyof T>(event: K, ...args: T[K]) {
>     this.listeners.get(event)?.forEach(fn => fn(...args));
>   }
> }
> ```

**Qué esperar:**
1. Documentación inicial con JSDoc
2. Revisión de completitud y claridad
3. Documentación refinada con ejemplos de uso

---

### Caso 4.3: Escribir tests exhaustivos

```
@orqu /refine
```

**Tarea a introducir:**
> Escribe tests unitarios exhaustivos con Vitest para esta función:
> ```typescript
> function parseQueryString(url: string): Record<string, string | string[]> {
>   const params: Record<string, string | string[]> = {};
>   const queryString = url.split('?')[1];
>   if (!queryString) return params;
>   
>   for (const pair of queryString.split('&')) {
>     const [key, value] = pair.split('=').map(decodeURIComponent);
>     if (key in params) {
>       const existing = params[key];
>       params[key] = Array.isArray(existing) 
>         ? [...existing, value] 
>         : [existing, value];
>     } else {
>       params[key] = value;
>     }
>   }
>   return params;
> }
> ```
> Cubre: casos normales, edge cases, y casos de error.

**Qué esperar:**
1. Tests iniciales
2. Revisión de cobertura y edge cases
3. Tests refinados con mayor cobertura

---

## Comparación de Patrones

| Patrón | Mejor para | Ejemplo típico |
|--------|------------|----------------|
| `/chain` | Tareas secuenciales con fases claras | Implementar feature completa |
| `/debate` | Decisiones con trade-offs | Elegir tecnología o arquitectura |
| `/moe` | Tareas multidisciplinarias | Código + tests + docs |
| `/refine` | Calidad crítica | Código de seguridad, APIs públicas |

---

## Tips para Mejores Resultados

1. **Sé específico**: Más contexto = mejores resultados
2. **Incluye ejemplos**: Si tienes código existente, inclúyelo
3. **Define constraints**: Menciona tecnologías, versiones, o limitaciones
4. **Usa el patrón adecuado**: Ver tabla de comparación arriba

---

## Troubleshooting

### "Faltan API keys"
```
@orqu /config
```
Configura las keys necesarias para los modelos que vas a usar.

### Respuestas cortadas
Los modelos tienen límites de tokens. Para tareas muy largas, divídelas en subtareas.

### Errores de rate limit
El sistema tiene rate limiting integrado, pero si ves errores 429, espera unos segundos y reintenta.

### Resultados inconsistentes
Los LLMs son no-determinísticos. Si el resultado no es satisfactorio, intenta de nuevo o usa `/refine` para iterar.
