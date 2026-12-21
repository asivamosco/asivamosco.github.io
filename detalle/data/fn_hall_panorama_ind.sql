-- =====================================================================================
-- kpi.fn_hall_panorama_ind  (PANORAMA de desempleo, inflación, economía y crimen)
-- Misma lectura que kpi.fn_hall_panorama (narcotráfico v4.39) y kpi.fn_hall_panorama_terr (terrorismo v5.3): titular + frases en lenguaje
-- de gente común, parado en el último mes, que mira hacia atrás un año y cinco años con las tendencias anuales de la ventana móvil
-- (tendencia principal > dos etapas > salto > cambio de nivel > estable > tramo corto > máximo / mínimo) y añade el pico del último año;
-- sin dirección clara solo queda el pico (o nada: devuelve NULL).
--   p_ind  'desempleo' | 'inflacion' | 'economia' | 'crimen'  (fija nombre, concordancia y unidad)
--   s_anu  la ventana de 5 meses que termina en el último mes, promediada en cada año (la misma de serie.serie_anios), del más antiguo al más reciente;
--          NULL en el año al que le falte algún mes de la ventana (así un hueco no se lee como años contiguos)
--   s_mes  los últimos 24 meses de la serie (índice o tasa), del más antiguo al último; NULL en el mes sin dato
--   p      {shift_pct, mov_pct, estable_pct, band_pct}: umbrales RELATIVOS (% del valor). CALIBRAR con datos reales: en una tasa (desempleo, inflación) o en un
--          índice que crece poco cada año (economía) un 5 % de movimiento es mucho; cada vista los fija en su CTE pan.
-- Requiere kpi.fn_hall_rel y kpi.fn_hall_mes_ref (se crean con vw_narcotrafico_detalle). Desplegar ANTES que las 4 vistas.
-- =====================================================================================
CREATE OR REPLACE FUNCTION kpi.fn_hall_panorama_ind(p_ind text, s_anu numeric[], s_mes numeric[], p_fin date, p jsonb)
RETURNS jsonb LANGUAGE plpgsql IMMUTABLE AS $f$
DECLARE
    nom   text := CASE p_ind WHEN 'desempleo' THEN 'Desempleo' WHEN 'inflacion' THEN 'Inflación' WHEN 'economia' THEN 'Economía' ELSE 'Criminalidad' END;
    suj   text := CASE p_ind WHEN 'desempleo' THEN 'el desempleo' WHEN 'inflacion' THEN 'la inflación' WHEN 'economia' THEN 'la economía' ELSE 'la criminalidad' END;
    nivn  text := CASE p_ind WHEN 'desempleo' THEN 'desempleo' WHEN 'inflacion' THEN 'inflación' WHEN 'economia' THEN 'la actividad económica' ELSE 'criminalidad' END;
    uni   text := CASE p_ind WHEN 'desempleo' THEN '%' WHEN 'inflacion' THEN '%' ELSE 'índice' END;
    fem   boolean := (p_ind <> 'desempleo');           -- inflación, economía y criminalidad son femeninos; todos van en singular
    par   text := CASE WHEN fem THEN 'pareja' ELSE 'parejo' END;
    v_viene text := 'viene';
    v_sub   text := 'subió';
    v_baj   text := 'bajó';
    v_disp  text := 'se disparó';
    v_desp  text := 'se desplomó';
    v_mant  text := 'se mantuvo ' || CASE WHEN fem THEN 'pareja' ELSE 'parejo' END;
    v_mov   text := 'se ha movido poco';
    v_esta  text := 'está';
    v_hasb  text := 'ha subido y bajado';
    t_sube  text := 'sube';
    t_baja  text := 'baja';
    t_cae   text := 'cae';
    t_mant  text := 'se mantiene';
    shft  numeric := COALESCE((p ->> 'shift_pct')::numeric, 25) / 100.0;
    mov   numeric := COALESCE((p ->> 'mov_pct')::numeric, 5) / 100.0;
    est   numeric := COALESCE((p ->> 'estable_pct')::numeric, 15) / 100.0;
    band  numeric := COALESCE((p ->> 'band_pct')::numeric, 5) / 100.0;
    na    int := COALESCE(array_length(s_anu, 1), 0);
    nmes  int := COALESCE(array_length(s_mes, 1), 0);
    a0    int := extract(year FROM p_fin)::int;
    y     numeric[];
    l12   numeric[];
    p12   numeric[];
    m     int;
    lo    int := 1;
    i     int;
    r     numeric;
    cur   numeric;
    mx    numeric;
    mn    numeric;
    av    numeric;
    piv   int := 0;
    best  numeric := 0;
    sgn   int := 0;
    rl    numeric;
    mv    int := 0;
    sl    int;
    rb    int := 0;
    -- v4.19: pasos anuales (y[k] -> y[k+1]) clasificados y agrupados en tramos
    npas  int := 0;                                  -- pasos anuales: m - 1 (hasta 4)
    cl    int[] := '{}';                             -- clase de cada paso: 1 sube, -1 baja, 0 parejo
    ns    int := 0;                                  -- tramos (años consecutivos con la misma dirección, tolerando 1 paso parejo)
    sg_d  int[] := '{}';                             -- dirección del tramo
    sg_a  int[] := '{}';                             -- primer paso del tramo
    sg_b  int[] := '{}';                             -- último paso del tramo
    sg_n  int[] := '{}';                             -- pasos con dirección dentro del tramo
    sg_p  int[] := '{}';                             -- pasos parejos tolerados dentro del tramo (0 o 1)
    lastk int := 0;
    n_par int := 0;
    pm    int := 0;                                  -- tramo principal (3 o más pasos en la misma dirección)
    pa    int;
    pb    int;
    pd    int;
    pre   numeric;
    post  numeric;
    persist boolean := false;
    is_max boolean;
    is_min boolean;
    muy   text;
    py    int;
    modo  text;
    dir   text;
    tit   text;
    s1    text;
    s2    text := '';
    -- último año
    ult   numeric;
    rk    int := 1;
    pk    int := 1;
    sm    numeric := 0;
    otros numeric;
    pico  boolean := false;
    c_up  int := 0;
    c_dn  int := 0;
    valid int := 0;
    rc    text;
    mu    text;
    nulos boolean := false;
BEGIN
    -- ===== Cinco años hacia atrás =====
    IF na < 4 THEN RETURN NULL; END IF;
    m := LEAST(5, na);
    y := s_anu[na - m + 1 : na];
    FOR i IN REVERSE m..1 LOOP                       -- si falta un año, se usa la parte continua más reciente
        IF y[i] IS NULL THEN lo := i + 1; EXIT; END IF;
    END LOOP;
    IF lo > 1 THEN y := y[lo : m]; m := m - lo + 1; END IF;
    IF m < 4 THEN RETURN NULL; END IF;

    cur := y[m];
    SELECT max(v), min(v), avg(v) INTO mx, mn, av FROM unnest(y) AS v;
    is_max := cur >= mx;
    is_min := cur <= mn;

    FOR i IN 2..m LOOP                               -- el salto anual más grande
        r := kpi.fn_hall_rel(y[i - 1], y[i]);
        IF abs(r) > best THEN best := abs(r); piv := i; sgn := CASE WHEN r > 0 THEN 1 ELSE -1 END; END IF;
    END LOOP;
    IF best < shft THEN piv := 0; END IF;

    rl := kpi.fn_hall_rel(y[m - 1], y[m]);           -- el último año frente al anterior
    mv := CASE WHEN rl >= mov THEN 1 WHEN rl <= -mov THEN -1 ELSE 0 END;
    IF mv <> 0 THEN                                  -- cuántos años seguidos iba en sentido contrario antes
        FOR i IN REVERSE m - 1..2 LOOP
            r := kpi.fn_hall_rel(y[i - 1], y[i]);
            IF (mv = 1 AND r <= -mov) OR (mv = -1 AND r >= mov) THEN rb := rb + 1; ELSE EXIT; END IF;
        END LOOP;
    END IF;
    -- ===== v4.19: clasificación de cada paso anual y agrupación en tendencias =====
    npas := m - 1;
    FOR i IN 2..m LOOP
        r := kpi.fn_hall_rel(y[i - 1], y[i]);
        cl := array_append(cl, CASE WHEN r >= mov THEN 1 WHEN r <= -mov THEN -1 ELSE 0 END);
    END LOOP;
    FOR i IN 1..npas LOOP
        IF cl[i] = 0 THEN n_par := n_par + 1; CONTINUE; END IF;
        IF ns > 0 AND sg_d[ns] = cl[i] AND (i - lastk - 1) + sg_p[ns] <= 1 THEN      -- misma dirección, con a lo sumo 1 paso parejo en medio
            sg_b[ns] := i; sg_n[ns] := sg_n[ns] + 1; sg_p[ns] := sg_p[ns] + (i - lastk - 1);
        ELSE
            ns := ns + 1; sg_d[ns] := cl[i]; sg_a[ns] := i; sg_b[ns] := i; sg_n[ns] := 1; sg_p[ns] := 0;
        END IF;
        lastk := i;
    END LOOP;
    FOR i IN 1..ns LOOP
        IF sg_n[i] >= 3 AND pm = 0 THEN pm := i; END IF;
    END LOOP;
    IF piv >= 2 AND piv < m THEN                     -- el salto "se mantiene" si los años siguientes no devuelven ni la mitad y quedan parejos
        pre := y[piv - 1]; post := y[piv]; persist := true;
        FOR i IN piv + 1..m LOOP
            IF (y[i] - pre) * sgn < 0.5 * abs(post - pre) THEN persist := false; END IF;
        END LOOP;
        FOR i IN piv..npas LOOP
            IF cl[i] <> 0 THEN persist := false; END IF;
        END LOOP;
    END IF;

    IF pm > 0 THEN                                   -- una tendencia principal: 3 o 4 pasos en la misma dirección
        modo := 'sostenida'; pa := sg_a[pm]; pb := sg_b[pm]; pd := sg_d[pm];
        dir := CASE WHEN pd > 0 THEN 'sube' ELSE 'baja' END;
        tit := nom || ': ' || (CASE WHEN pd > 0 THEN 'alza' ELSE 'baja' END) || ' sostenida';
        IF pb = npas THEN                            -- la tendencia llega hasta este año
            s1 := CASE WHEN pa = 1 THEN 'En los últimos ' || m || ' años ' || suj || ' ' || v_viene || ' '
                       ELSE 'Desde ' || (a0 - (m - pa)) || ' ' || suj || ' ' || v_viene || ' ' END
                  || (CASE WHEN pd > 0 THEN 'subiendo' ELSE 'bajando' END)
                  || (CASE WHEN sg_p[pm] = 0 THEN ' año tras año' ELSE ', con un año parejo de por medio' END)
                  || CASE WHEN (pd > 0 AND is_max) OR (pd < 0 AND is_min)
                          THEN ', y este año marca su nivel más ' || (CASE WHEN pd > 0 THEN 'alto' ELSE 'bajo' END) ELSE '' END;
        ELSE                                         -- la tendencia se detuvo antes del último año
            s1 := 'Entre ' || (a0 - (m - pa)) || ' y ' || (a0 - (m - pb - 1)) || ' ' || suj || ' ' || (CASE WHEN pd > 0 THEN v_sub ELSE v_baj END)
                  || ' de forma sostenida' || (CASE WHEN sg_p[pm] = 1 THEN ', con un año parejo de por medio' ELSE '' END)
                  || ', y este año ' || (CASE WHEN cl[npas] = 0 THEN v_mant WHEN cl[npas] < 0 THEN v_baj ELSE v_sub END);
            -- v4.37: el título dice lo que pasó este año (antes decía solo "alza sostenida" aunque este año bajara) y la dirección es la de este año
            tit := nom || ': ' || (CASE WHEN pd > 0 THEN 'alza' ELSE 'baja' END) || ' hasta ' || (a0 - (m - pb - 1))
                   || (CASE WHEN cl[npas] = 0 THEN ' y este año ' || t_mant || ' ' || par
                      WHEN cl[npas] < 0 THEN ' y este año ' || t_baja ELSE ' y este año ' || t_sube END);
            dir := CASE WHEN cl[npas] < 0 THEN 'baja' WHEN cl[npas] > 0 THEN 'sube' ELSE dir END;
        END IF;
    ELSIF ns = 2 AND sg_d[1] <> sg_d[2] AND sg_n[1] >= 2 AND sg_n[2] >= 2 THEN      -- dos etapas: cambio de rumbo
        modo := 'etapas'; dir := CASE WHEN sg_d[2] > 0 THEN 'sube' ELSE 'baja' END;
        tit := nom || ': ' || (CASE WHEN sg_d[1] > 0 THEN t_sube ELSE t_baja END) || ' hasta ' || (a0 - (m - sg_b[1] - 1))
               || ' y luego ' || (CASE WHEN sg_d[2] > 0 THEN t_sube ELSE t_baja END);
        s1  := 'En los últimos ' || m || ' años ' || suj || ' ' || (CASE WHEN sg_d[1] > 0 THEN v_sub ELSE v_baj END)
               || ' entre ' || (a0 - (m - sg_a[1])) || ' y ' || (a0 - (m - sg_b[1] - 1)) || ' y después ' || (CASE WHEN sg_d[2] > 0 THEN v_sub ELSE v_baj END)
               || ' hasta ' || (a0 - (m - sg_b[2] - 1));
    ELSIF abs(rl) >= shft THEN
        modo := 'salto'; sl := CASE WHEN rl > 0 THEN 1 ELSE -1 END; dir := CASE WHEN sl > 0 THEN 'sube' ELSE 'baja' END;
        tit := nom || ': ' || (CASE WHEN sl > 0 THEN t_sube ELSE t_cae END) || ' con fuerza este año';
        s1  := 'Este año ' || suj || ' ' || (CASE WHEN sl > 0 THEN v_disp ELSE v_desp END) || ' frente a ' || (a0 - 1)
               || CASE WHEN rb >= 2 THEN ', tras ' || rb || ' años de ' || (CASE WHEN sl > 0 THEN 'baja' ELSE 'alza' END)
                       WHEN piv = m THEN ', el mayor cambio de los últimos ' || m || ' años' ELSE '' END;
    ELSIF piv >= 2 AND persist THEN                  -- cambio de nivel: salto fuerte y los años siguientes quedan parejos, sin devolverse
        modo := 'nivel'; dir := CASE WHEN sgn > 0 THEN 'sube' ELSE 'baja' END;
        py  := a0 - (m - piv);                       -- año del salto
        -- "Se mantiene el nivel de desempleo desde el aumento de 2023": no se juzga si subir es bueno o malo; se habla de aumento / disminución
        tit := nom || ': ' || t_mant || ' en un nivel ' || (CASE WHEN sgn > 0 THEN 'alto' ELSE 'bajo' END) || ' desde ' || py;
        s1  := 'Se mantiene el nivel de ' || nivn
               || ' desde ' || (CASE WHEN sgn > 0 THEN 'el aumento' ELSE 'la disminución' END) || ' de ' || py || ' y este año sigue parejo';
    ELSIF (mx - mn) / NULLIF(av, 0) < est OR (n_par >= npas - 1 AND (mx - mn) / NULLIF(av, 0) < shft) THEN
        modo := 'estable'; dir := 'estable';
        tit := nom || ': ' || t_mant || ' estable';
        s1  := 'En los últimos ' || m || ' años ' || suj || ' ' || v_mov;
    ELSIF ns = 1 AND sg_n[1] >= 2 THEN               -- un solo tramo corto (2 pasos); el resto del periodo, parejo
        modo := 'tramo'; pd := sg_d[1]; dir := CASE WHEN pd > 0 THEN 'sube' ELSE 'baja' END;
        tit := nom || ': ' || (CASE WHEN pd > 0 THEN t_sube ELSE t_baja END) || ' entre ' || (a0 - (m - sg_a[1])) || ' y ' || (a0 - (m - sg_b[1] - 1));
        s1  := 'En los últimos ' || m || ' años ' || suj || ' ' || (CASE WHEN pd > 0 THEN v_sub ELSE v_baj END)
               || ' entre ' || (a0 - (m - sg_a[1])) || ' y ' || (a0 - (m - sg_b[1] - 1)) || ' y en el resto del periodo ' || v_mant;
    ELSIF is_max THEN
        modo := 'irregular'; dir := 'sube';
        tit := nom || ': en su nivel más alto de ' || m || ' años';
        s1  := upper(left(suj, 1)) || substr(suj, 2) || ' ' || v_esta || ' en su nivel más alto de los últimos ' || m || ' años';
    ELSIF is_min THEN
        modo := 'irregular'; dir := 'baja';
        tit := nom || ': en su nivel más bajo de ' || m || ' años';
        s1  := upper(left(suj, 1)) || substr(suj, 2) || ' ' || v_esta || ' en su nivel más bajo de los últimos ' || m || ' años';
    ELSE
        modo := 'irregular'; dir := 'estable';
        tit := nom || ': sin rumbo claro';
        s1  := 'En los últimos ' || m || ' años ' || suj || ' ' || v_hasb || ' sin una dirección clara';
    END IF;

    -- ===== Último año =====
    IF nmes >= 12 THEN
        l12 := s_mes[nmes - 11 : nmes];
        FOR i IN 1..12 LOOP
            IF l12[i] IS NULL THEN nulos := true; END IF;
        END LOOP;
        IF NOT nulos THEN
            ult := l12[12];
            mx  := l12[1];
            FOR i IN 1..12 LOOP
                sm := sm + l12[i];
                IF i < 12 AND l12[i] > ult THEN rk := rk + 1; END IF;
                IF l12[i] > mx THEN mx := l12[i]; pk := i; END IF;
            END LOOP;
            otros := (sm - mx) / 11.0;
            pico  := pk <> 12 AND otros > 0 AND mx >= 1.5 * otros;       -- un pico claro, no una subida cualquiera
            IF nmes >= 24 THEN
                p12 := s_mes[nmes - 23 : nmes - 12];
                FOR i IN 1..12 LOOP
                    IF p12[i] IS NOT NULL THEN
                        valid := valid + 1;
                        IF l12[i] > p12[i] * (1 + band) OR (p12[i] = 0 AND l12[i] > 0) THEN c_up := c_up + 1;
                        ELSIF l12[i] < p12[i] * (1 - band) THEN c_dn := c_dn + 1; END IF;
                    END IF;
                END LOOP;
            END IF;
            mu := kpi.fn_hall_mes_ref(p_fin, p_fin);
            rc := CASE WHEN rk = 1  THEN mu || ' fue el mes más alto'
                       WHEN rk <= 2 THEN mu || ' cerró entre los meses más altos'
                       WHEN rk = 12 THEN mu || ' fue el mes más bajo'
                       WHEN rk >= 11 THEN mu || ' cerró entre los meses más bajos' END;
            s2 := CASE   -- v4.37: sin la frase del mes de cierre (ya la dice la tarjeta del último mes)
                       WHEN pico THEN 'Durante el último año el pico fue en ' || kpi.fn_hall_mes_ref((p_fin - (12 - pk) * interval '1 month')::date, p_fin) || '.'
                       ELSE '' END;
        END IF;
    END IF;

    -- v4.39: sin dirección clara no se menciona: solo el pico del último año, o nada
    IF modo = 'irregular' AND dir = 'estable' THEN
        IF s2 = '' THEN RETURN NULL; END IF;
        tit := nom || ': pico en ' || kpi.fn_hall_mes_ref((p_fin - (12 - pk) * interval '1 month')::date, p_fin);
        s1  := '';
    END IF;

    RETURN jsonb_build_object(
        'bloque',        'conjunto',
        'origen_bloque', 'panorama',
        'grupo',         'panorama',
        'variable',      p_ind,
        'nivel',         'panorama',
        'patron',        'panorama',
        'subtipo',       modo,
        'direccion',     dir,
        'tipo',          'panorama_' || dir,            -- el sufijo _sube / _baja da el color en el front
        'titulo',        tit,
        'texto',         CASE WHEN s1 <> '' THEN s1 || '.' || CASE WHEN s2 <> '' THEN ' ' || s2 ELSE '' END ELSE s2 END,
        'valor',         round(cur, 4),
        'unidad',        uni,
        'prioridad',     1,
        'intensidad',    1,
        'evidencia',     jsonb_build_object('modo', modo, 'anios', to_jsonb(y), 'meses_arriba', c_up, 'meses_abajo', c_dn, 'meses_validos', valid));
END
$f$;