const express = require('express');
const router = express.Router();
const pool = require('../db/conexion');

// Página principal
router.get('/', async (req, res) => {
    try {
        const resultado = await pool.query(`
            SELECT libros.codigo,
                   libros.nombre,
                   libros.autor,
                   libros.fecha_publicacion,
                   categorias.nombre AS categoria
            FROM libros
            INNER JOIN categorias
            ON libros.categoria_id = categorias.id
            ORDER BY libros.codigo ASC
        `);

        res.render('index', {
            libros: resultado.rows
        });

    } catch (error) {
        console.log(error);
    }
});

// Formulario nuevo libro
router.get('/nuevo', async (req, res) => {

    const categorias = await pool.query('SELECT * FROM categorias');

    res.render('nuevo', {
        categorias: categorias.rows
    });
});

// Guardar libro
router.post('/guardar', async (req, res) => {

    const {
        nombre,
        autor,
        fecha_publicacion,
        categoria_id
    } = req.body;

    await pool.query(
        `INSERT INTO libros(nombre, autor, fecha_publicacion, categoria_id)
         VALUES($1,$2,$3,$4)`,
        [nombre, autor, fecha_publicacion, categoria_id]
    );

    res.redirect('/');
});

// Formulario editar
router.get('/editar/:id', async (req, res) => {

    const id = req.params.id;

    const libro = await pool.query(
        'SELECT * FROM libros WHERE codigo=$1',
        [id]
    );

    const categorias = await pool.query('SELECT * FROM categorias');

    res.render('editar', {
        libro: libro.rows[0],
        categorias: categorias.rows
    });
});

// Actualizar libro
router.put('/actualizar/:id', async (req, res) => {

    const id = req.params.id;

    const {
        nombre,
        autor,
        fecha_publicacion,
        categoria_id
    } = req.body;

    await pool.query(
        `UPDATE libros
         SET nombre=$1,
             autor=$2,
             fecha_publicacion=$3,
             categoria_id=$4
         WHERE codigo=$5`,
        [nombre, autor, fecha_publicacion, categoria_id, id]
    );

    res.redirect('/');
});

// Eliminar libro
router.delete('/eliminar/:id', async (req, res) => {

    const id = req.params.id;

    await pool.query(
        'DELETE FROM libros WHERE codigo=$1',
        [id]
    );

    res.redirect('/');
});

// Reportes
router.get('/reportes', async (req, res) => {

    const totalLibros = await pool.query(
        'SELECT COUNT(*) FROM libros'
    );

    const totalCategorias = await pool.query(
        'SELECT COUNT(*) FROM categorias'
    );

    const empleados = await pool.query(
        'SELECT * FROM empleados'
    );

    res.render('reportes', {
        totalLibros: totalLibros.rows[0].count,
        totalCategorias: totalCategorias.rows[0].count,
        empleados: empleados.rows
    });
});

// Vista buscar libro
router.get('/buscar-libro', async (req, res) => {

    const libros = await pool.query(
        'SELECT * FROM libros ORDER BY codigo'
    );

    res.render('buscarLibro', {
        libros: libros.rows,
        resultado: null
    });
});

// Ejecutar procedimiento
router.post('/buscar-libro', async (req, res) => {

    const { codigo } = req.body;

    const libros = await pool.query(
        'SELECT * FROM libros ORDER BY codigo'
    );

    const client = await pool.connect();

    try {

        await client.query('BEGIN');

        // Llamar procedimiento PostgreSQL
        await client.query(
            'CALL obtener_libro($1, $2)',
            [codigo, 'mi_cursor']
        );

        // Obtener resultado del cursor
        const resultado = await client.query(
            'FETCH ALL FROM mi_cursor'
        );

        await client.query('COMMIT');

        res.render('buscarLibro', {
            libros: libros.rows,
            resultado: resultado.rows[0]
        });

    } catch (error) {

        await client.query('ROLLBACK');
        console.log(error);

    } finally {

        client.release();

    }
});
// Reporte Cursores
router.get('/cursores', async (req, res) => {

    // Ejecutar procedimiento
    await pool.query('CALL procesar_empleados()');

    // Obtener emp4
    const empleados = await pool.query(
        'SELECT * FROM emp4 ORDER BY nro'
    );

    // Estadísticas
    const salarios = await pool.query(`
        SELECT
            cod_dept,
            SUM(salario) AS total_salario,
            COUNT(*) AS total_empleados
        FROM empleados
        GROUP BY cod_dept
        ORDER BY cod_dept
    `);

    res.render('cursores', {
        empleados: empleados.rows,
        salarios: salarios.rows
    });
});

module.exports = router;