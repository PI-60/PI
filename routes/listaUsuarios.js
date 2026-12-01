
import express from 'express';
import { gerarHash } from '../utils/senha.js';
import db from '../database.js';

import {
    exigirLogin,
    exigirCoordenador,
    exigirAdministrador,
    exigirCoordenadorOuAdministrador
} from '../middleware/permissoes.js';

const router = express.Router();

// ========================================
// LISTAGEM DE USUÁRIOS E MINISTRANTES
// ========================================

router.get('/usuarios', exigirLogin, async (req, res) => {
    try {
        const emailLogado = req.session.usuario.email;

        const [coordenadores] = await db.execute(
            'SELECT email FROM coordenador WHERE email = ?',
            [emailLogado]
        );

        const [administradores] = await db.execute(
            'SELECT email FROM administrador WHERE email = ?',
            [emailLogado]
        );
        const ehCoordenador = coordenadores.length > 0;
        const ehAdministrador = administradores.length > 0;

        const [usuarios] = await db.execute(`
            SELECT
                u.email,
                u.nome,
                u.telefone,
                u.CPF,
                u.ativo,
                CASE
                    WHEN b.email IS NOT NULL THEN 'bolsista'
                    WHEN a.email IS NOT NULL THEN 'administrador'
                    WHEN c.email IS NOT NULL THEN 'coordenador'
                    ELSE 'usuario'
                END AS tipo,
                CASE WHEN a.email IS NOT NULL THEN 1 ELSE 0 END AS administrador,
                CASE WHEN c.email IS NOT NULL THEN 1 ELSE 0 END AS coordenador,
                CASE WHEN b.email IS NOT NULL THEN 1 ELSE 0 END AS bolsista,
                0 AS ministrante
            FROM usuario u
            LEFT JOIN administrador a ON a.email = u.email
            LEFT JOIN coordenador c ON c.email = u.email
            LEFT JOIN bolsista b ON b.email = u.email
            WHERE u.ativo = TRUE

            UNION ALL

            SELECT
                m.email,
                m.nome,
                m.telefone,
                NULL AS CPF,
                m.ativo,
                'ministrante' AS tipo,
                0 AS administrador,
                0 AS coordenador,
                0 AS bolsista,
                1 AS ministrante
            FROM ministrante m
            WHERE m.ativo = TRUE
            AND NOT EXISTS (
                SELECT 1
                FROM usuario u
                WHERE u.email = m.email
            )

            ORDER BY nome
        `);
        return res.render('telaUsuario', {
            layout: 'layouts/telasNavegacao',
            usuarios,
            ehCoordenador,
            ehAdministrador
        });

    } catch (erro) {
        console.error('Erro ao listar usuários:', erro);
        return res.status(500).send('Erro ao carregar a lista de usuários.');
    }
});

// ========================================
// LISTAGEM DE USUÁRIOS DESATIVADOS
// ========================================

router.get('/usuarios/desativados', exigirLogin, async (req, res) => {
    try {
        const emailLogado = req.session.usuario.email;

        const [coordenadores] = await db.execute(
            'SELECT email FROM coordenador WHERE email = ?',
            [emailLogado]
        );

        const [administradores] = await db.execute(
            'SELECT email FROM administrador WHERE email = ?',
            [emailLogado]
        );

        const ehCoordenador = coordenadores.length > 0;
        const ehAdministrador = administradores.length > 0;

        const [usuarios] = await db.execute(`
            SELECT
                u.email,
                u.nome,
                u.telefone,
                u.CPF,
                u.ativo,
                CASE
                    WHEN b.email IS NOT NULL THEN 'bolsista'
                    WHEN a.email IS NOT NULL THEN 'administrador'
                    WHEN c.email IS NOT NULL THEN 'coordenador'
                    ELSE 'usuario'
                END AS tipo,
                CASE WHEN a.email IS NOT NULL THEN 1 ELSE 0 END AS administrador,
                CASE WHEN c.email IS NOT NULL THEN 1 ELSE 0 END AS coordenador,
                CASE WHEN b.email IS NOT NULL THEN 1 ELSE 0 END AS bolsista,
                0 AS ministrante
            FROM usuario u
            LEFT JOIN administrador a ON a.email = u.email
            LEFT JOIN coordenador c ON c.email = u.email
            LEFT JOIN bolsista b ON b.email = u.email
            WHERE u.ativo = FALSE

            UNION ALL

            SELECT
                m.email,
                m.nome,
                m.telefone,
                NULL AS CPF,
                m.ativo,
                'ministrante' AS tipo,
                0 AS administrador,
                0 AS coordenador,
                0 AS bolsista,
                1 AS ministrante
            FROM ministrante m
            WHERE m.ativo = FALSE
            AND NOT EXISTS (
                SELECT 1
                FROM usuario u
                WHERE u.email = m.email
            )

            ORDER BY nome
        `);

        return res.render('telaUsuariosDesativados', {
            layout: 'layouts/telasNavegacao',
            usuarios,
            ehCoordenador,
            ehAdministrador
        });

    } catch (erro) {
        console.error('Erro ao listar usuários desativados:', erro);
        return res.status(500).send('Erro ao carregar usuários desativados.');
    }
});

// ========================================
// VISUALIZAR USUÁRIO OU MINISTRANTE
// ========================================

router.get('/usuarios/visualizar/:email', exigirLogin, async (req, res) => {
    try {
        const email = req.params.email;

        const [usuarios] = await db.execute(
            `SELECT
                u.email,
                u.nome,
                u.telefone,
                u.CPF,
                u.ativo,
                CASE WHEN a.email IS NOT NULL THEN 1 ELSE 0 END AS administrador,
                CASE WHEN c.email IS NOT NULL THEN 1 ELSE 0 END AS coordenador,
                CASE WHEN b.email IS NOT NULL THEN 1 ELSE 0 END AS bolsista,
                0 AS ministrante
            FROM usuario u
            LEFT JOIN administrador a ON a.email = u.email
            LEFT JOIN coordenador c ON c.email = u.email
            LEFT JOIN bolsista b ON b.email = u.email
            WHERE u.email = ?

            UNION ALL

            SELECT
                m.email,
                m.nome,
                m.telefone,
                NULL AS CPF,
                m.ativo,
                0 AS administrador,
                0 AS coordenador,
                0 AS bolsista,
                1 AS ministrante
            FROM ministrante m
            WHERE m.email = ?
            AND NOT EXISTS (
                SELECT 1
                FROM usuario u
                WHERE u.email = m.email
            )`,
            [email, email]
        );
        if (usuarios.length === 0) {
            return res.status(404).send('Cadastro não encontrado.');
        }

        return res.render('telaVisualizarUsuario', {
            layout: 'layouts/telasNavegacao',
            usuario: usuarios[0]
        });

    } catch (erro) {
        console.error('Erro ao visualizar cadastro:', erro);
        return res.status(500).send('Erro ao carregar os dados.');
    }
});


// ========================================
// ABRIR FORMULÁRIO DE EDIÇÃO DE USUÁRIO
// SOMENTE COORDENADORES
// ========================================

router.get(
    '/usuarios/editar/:email',
    exigirCoordenador,
    async (req, res) => {
        try {
            const email = req.params.email;

            const [usuarios] = await db.execute(
                `SELECT
                    u.email,
                    u.nome,
                    u.telefone,
                    u.CPF,
                    CASE
                        WHEN b.email IS NOT NULL THEN 'bolsista'
                        WHEN a.email IS NOT NULL THEN 'administrador'
                        WHEN c.email IS NOT NULL THEN 'coordenador'
                        ELSE 'usuario'
                    END AS tipo,
                    CASE
                        WHEN b.email IS NOT NULL THEN 1
                        ELSE 0
                    END AS bolsista,
                    CASE
                        WHEN a.email IS NOT NULL THEN 1
                        ELSE 0
                    END AS administrador
                FROM usuario u
                LEFT JOIN administrador a ON a.email = u.email
                LEFT JOIN coordenador c ON c.email = u.email
                LEFT JOIN bolsista b ON b.email = u.email
               WHERE u.email = ?`,
[email]
            );

            if (usuarios.length === 0) {
                return res.status(404).send('Usuário não encontrado.');
            }

            return res.render('telaCadastroB', {
                layout: 'layouts/cadastro',
                usuario: usuarios[0],
                editandoUsuario: true,
                ehCoordenador: true
            });

        } catch (erro) {
            console.error('Erro ao abrir edição de usuário:', erro);
            return res.status(500).send('Erro ao abrir o cadastro.');
        }
    }
);


// ========================================
// ABRIR FORMULÁRIO DE EDIÇÃO DE MINISTRANTE
// COORDENADORES E ADMINISTRADORES
// ========================================

router.get(
    '/usuarios/ministrantes/editar/:email',
    exigirCoordenadorOuAdministrador,
    async (req, res) => {
        try {
            const email = req.params.email;

            const [ministrantes] = await db.execute(
                `SELECT email, nome, telefone
                 FROM ministrante
                 WHERE email = ?`,
                [email]
            );

            if (ministrantes.length === 0) {
                return res.status(404).send('Ministrante não encontrado.');
            }

            return res.render('telaCadastroB', {
                layout: 'layouts/cadastro',
                usuario: {
                    ...ministrantes[0],
                    tipo: 'ministrante',
                    CPF: null
                },
                editandoUsuario: true,
                editandoMinistrante: true
            });

        } catch (erro) {
            console.error('Erro ao abrir edição de ministrante:', erro);
            return res.status(500).send('Erro ao abrir o cadastro.');
        }
    }
);


// ========================================
// SALVAR EDIÇÃO DE USUÁRIO
// SOMENTE COORDENADORES
// ========================================


// ========================================
// SALVAR EDIÇÃO DE USUÁRIO
// SOMENTE COORDENADORES
// ========================================

router.post(
    '/usuarios/editar/:email',
    exigirCoordenador,
    async (req, res) => {
        const email = req.params.email;
        const { nome, telefone, cpf, tornarAdministrador } = req.body;

        if (!nome?.trim()) {
            return res.status(400).send('O nome é obrigatório.');
        }

        const concederAdministrador = tornarAdministrador === '1';

        if (
            concederAdministrador &&
            email === req.session.usuario.email
        ) {
            return res.status(403).send(
                'Você não pode alterar suas próprias permissões.'
            );
        }

        try {
            const [usuarios] = await db.execute(
                'SELECT email FROM usuario WHERE email = ?',
                [email]
            );

            if (usuarios.length === 0) {
                return res.status(404).send('Usuário não encontrado.');
            }

            await db.beginTransaction();

            try {
                await db.execute(
                    `UPDATE usuario
                     SET nome = ?, telefone = ?, CPF = ?
                     WHERE email = ?`,
                    [
                        nome.trim(),
                        telefone?.trim() || null,
                        cpf?.trim() || null,
                        email
                    ]
                );

                if (concederAdministrador) {
                    const [bolsistas] = await db.execute(
                        'SELECT email FROM bolsista WHERE email = ?',
                        [email]
                    );

                    if (bolsistas.length === 0) {
                        await db.rollback();

                        return res.status(400).send(
                            'Somente bolsistas podem receber essa permissão.'
                        );
                    }

                    const [administradores] = await db.execute(
                        'SELECT email FROM administrador WHERE email = ?',
                        [email]
                    );

                    if (administradores.length === 0) {
                        await db.execute(
                            'INSERT INTO administrador (email) VALUES (?)',
                            [email]
                        );
                    }
                }

                await db.commit();

                return res.redirect(
                    '/usuarios?mensagem=usuarioEditado'
                );

            } catch (erro) {
                await db.rollback();
                throw erro;
            }

        } catch (erro) {
            console.error('Erro ao editar usuário:', erro);

            return res.status(500).send(
                'Erro ao salvar a edição do usuário.'
            );
        }
    }
);


// ========================================
// SALVAR EDIÇÃO DE MINISTRANTE
// COORDENADORES E ADMINISTRADORES
// ========================================

router.post(
    '/usuarios/ministrantes/editar/:email',
    exigirCoordenadorOuAdministrador,
    async (req, res) => {
        const email = req.params.email;
        const { nome, telefone } = req.body;

        if (!nome?.trim()) {
            return res.status(400).send('O nome é obrigatório.');
        }

        try {
            const [ministrantes] = await db.execute(
                'SELECT email FROM ministrante WHERE email = ?',
                [email]
            );

            if (ministrantes.length === 0) {
                return res.status(404).send('Ministrante não encontrado.');
            }

            await db.execute(
                `UPDATE ministrante
                 SET nome = ?, telefone = ?
                 WHERE email = ?`,
                [
                    nome.trim(),
                    telefone?.trim() || null,
                    email
                ]
            );

            return res.redirect('/usuarios?mensagem=usuarioEditado');

        } catch (erro) {
            console.error('Erro ao editar ministrante:', erro);
            return res.status(500).send(
                'Erro ao salvar a edição do ministrante.'
            );
        }
    }
);


// ========================================
// CADASTRO DE USUÁRIO
// SOMENTE COORDENADORES
// ========================================

router.post(
    '/usuarios/cadastrar',
    exigirCoordenador,
    async (req, res) => {
        const { nome, email, senha, telefone, cpf, tipo, siape } = req.body;

        const tiposPermitidos = [
            'coordenador',
            'bolsista'
        ];

        if (!nome?.trim() || !email?.trim() || !senha || !tipo) {
            return res.status(400).send(
                'Preencha nome, e-mail, senha e tipo de usuário.'
            );
        }

        if (!tiposPermitidos.includes(tipo)) {
            return res.status(400).send('Tipo de usuário inválido.');
        }

        if (tipo === 'coordenador' && !siape?.trim()) {
            return res.status(400).send('Informe o SIAPE do coordenador.');
        }

        try {
            await db.execute(
                `INSERT INTO usuario
                    (email, nome, senha, telefone, CPF)
                 VALUES (?, ?, ?, ?, ?)`,
                [
                    email.trim(),
                    nome.trim(),
                    await gerarHash(senha),
                    telefone?.trim() || null,
                    cpf?.trim() || null
                ]
            );

            if (tipo === 'coordenador') {
                await db.execute(
                    `INSERT INTO coordenador (email, SIAPE)
                     VALUES (?, ?)`,
                    [email.trim(), siape.trim()]
                );
            }

            if (tipo === 'bolsista') {
                await db.execute(
                    'INSERT INTO bolsista (email) VALUES (?)',
                    [email.trim()]
                );
            }

            return res.redirect('/usuarios?mensagem=usuarioCadastrado');

        } catch (erro) {
            console.error('Erro ao cadastrar usuário:', erro);

            if (erro.code === 'ER_DUP_ENTRY') {
                return res.status(409).send(
                    'Já existe um cadastro com esse e-mail ou SIAPE.'
                );
            }

            return res.redirect('/usuarios?mensagem=erro');
        }
    }
);


// ========================================
// CADASTRO DE MINISTRANTE
// COORDENADORES E ADMINISTRADORES
// ========================================

router.post(
    '/usuarios/ministrantes/cadastrar',
    exigirCoordenadorOuAdministrador,
    async (req, res) => {
        const { nome, email, telefone } = req.body;

        if (!nome?.trim() || !email?.trim()) {
            return res.status(400).send(
                'Preencha nome e e-mail do ministrante.'
            );
        }

        try {
            await db.execute(
                `INSERT INTO ministrante (email, nome, telefone)
                 VALUES (?, ?, ?)`,
                [
                    email.trim(),
                    nome.trim(),
                    telefone?.trim() || null
                ]
            );

            return res.redirect('/usuarios?mensagem=usuarioCadastrado');

        } catch (erro) {
            console.error('Erro ao cadastrar ministrante:', erro);

            if (erro.code === 'ER_DUP_ENTRY') {
                return res.status(409).send(
                    'Já existe um ministrante com esse e-mail.'
                );
            }

            return res.redirect('/usuarios?mensagem=erro');
        }
    }
);


// ========================================
// EXCLUIR USUÁRIO
// SOMENTE COORDENADORES
// ========================================

router.post(
    '/usuarios/excluir/:email',
    exigirCoordenador,
    async (req, res) => {
        const email = req.params.email;

        try {
            const [encontrados] = await db.execute(
                'SELECT email FROM usuario WHERE email = ?',
                [email]
            );

            if (encontrados.length === 0) {
                return res.status(404).send('Usuário não encontrado.');
            }

            if (req.session.usuario.email === email) {
                return res.status(403).send(
                    'Você não pode excluir a própria conta.'
                );
            }

            await db.beginTransaction();

            try {
                await db.execute(
                    'DELETE FROM administrador WHERE email = ?',
                    [email]
                );

                await db.execute(
                    'DELETE FROM coordenador WHERE email = ?',
                    [email]
                );

                await db.execute(
                    'DELETE FROM bolsista WHERE email = ?',
                    [email]
                );

                await db.execute(
                    'DELETE FROM usuario WHERE email = ?',
                    [email]
                );

                await db.commit();

                return res.redirect('/usuarios?mensagem=usuarioExcluido');

            } catch (erro) {
                await db.rollback();
                throw erro;
            }

        } catch (erro) {
            console.error('Erro ao excluir usuário:', erro);
            return res.status(500).send('Erro ao excluir usuário.');
        }
    }
);


// ========================================
// EXCLUIR MINISTRANTE
// COORDENADORES E ADMINISTRADORES
// ========================================

router.post(
    '/usuarios/ministrantes/excluir/:email',
    exigirCoordenadorOuAdministrador,
    async (req, res) => {
        const email = req.params.email;

        try {
            const [ministrantes] = await db.execute(
                'SELECT email FROM ministrante WHERE email = ?',
                [email]
            );

            if (ministrantes.length === 0) {
                return res.status(404).send(
                    'Ministrante não encontrado.'
                );
            }

            await db.execute(
                `UPDATE oficina
                 SET ministrante_email = NULL
                 WHERE ministrante_email = ?`,
                [email]
            );

            await db.execute(
                'DELETE FROM ministrante WHERE email = ?',
                [email]
            );

            return res.redirect('/usuarios?mensagem=usuarioExcluido');

        } catch (erro) {
            console.error('Erro ao excluir ministrante:', erro);
            return res.status(500).send('Erro ao excluir ministrante.');
        }
    }
);


// ========================================
// TORNAR BOLSISTA TAMBÉM ADMINISTRADOR
// SOMENTE COORDENADORES
// ========================================

router.post(
    '/usuarios/tornar-administrador/:email',
    exigirCoordenador,
    async (req, res) => {
        const email = req.params.email;
        const emailLogado = req.session.usuario.email;

        if (email === emailLogado) {
            return res.status(403).send(
                'Você não pode alterar suas próprias permissões.'
            );
        }

        try {
            const [bolsistas] = await db.execute(
                'SELECT email FROM bolsista WHERE email = ?',
                [email]
            );

            if (bolsistas.length === 0) {
                return res.status(404).send(
                    'Este usuário não é um bolsista.'
                );
            }

            const [administradores] = await db.execute(
                'SELECT email FROM administrador WHERE email = ?',
                [email]
            );

            if (administradores.length > 0) {
                return res.redirect('/usuarios?mensagem=erro');
            }

            await db.execute(
                'INSERT INTO administrador (email) VALUES (?)',
                [email]
            );

            return res.redirect(
                '/usuarios?mensagem=administradorConcedido'
            );

        } catch (erro) {
            console.error('Erro ao promover bolsista:', erro);
            return res.status(500).send(
                'Erro ao conceder permissão de administrador.'
            );
        }
    }
);


export default router;
