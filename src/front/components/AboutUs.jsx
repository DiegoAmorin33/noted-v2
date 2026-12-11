import React from "react";
import PropTypes from "prop-types";
import { motion } from "motion/react";
import { getNotePalette } from "../lib/notePalette";
import { headingClass, pageClass } from "../ui/styles";

const values = [
  ["Colaboración", "Creemos en la fuerza de las ideas compartidas."],
  ["Respeto", "Fomentamos un espacio inclusivo y libre de juicios."],
  ["Accesibilidad", "Queremos que cualquier persona pueda participar sin barreras."],
  ["Innovación", "Buscamos mejorar constantemente la experiencia del usuario."],
  ["Comunidad", "Promovemos la ayuda mutua y el aprendizaje colectivo."],
];

// Un post-it que aparece al hacer scroll (whileInView). Con "reducir
// movimiento" activado, MotionConfig del Layout quita el desplazamiento.
const Sticky = ({ tag, tilt = 0, title, children }) => {
  const palette = getNotePalette([tag]);
  return (
    <motion.section
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0, rotate: tilt }}
      viewport={{ once: true, amount: 0.3 }}
      transition={{ type: "spring", stiffness: 220, damping: 24 }}
      className={`tw:rounded-note tw:p-6 tw:shadow-md tw:sm:p-8 tw:dark:shadow-black/40 ${palette.paper} ${palette.ink}`}
    >
      <h2 className="tw:m-0 tw:mb-3 tw:font-display tw:text-2xl tw:font-bold">{title}</h2>
      {children}
    </motion.section>
  );
};

Sticky.propTypes = {
  tag: PropTypes.string.isRequired,
  tilt: PropTypes.number,
  title: PropTypes.string.isRequired,
  children: PropTypes.node,
};

const AboutUs = () => (
  <main className={pageClass}>
    <div className="tw:mx-auto tw:max-w-3xl tw:px-4 tw:py-10">
      <h1 className={`${headingClass} tw:text-3xl tw:sm:text-4xl`}>Sobre nosotros</h1>

      <div className="tw:mt-8 tw:flex tw:flex-col tw:gap-8">
        <Sticky tag="culinario" tilt={-0.6} title="¿Qué es Noted?">
          <p className="tw:m-0 tw:leading-relaxed">
            <strong>Noted</strong> es un espacio digital para compartir, descubrir y discutir ideas de forma
            sencilla. Puedes publicar notas anónimas o desde tu perfil, y así fomentar el diálogo abierto, la
            colaboración y la comunidad.
          </p>
          <p className="tw:mt-3 tw:mb-0 tw:leading-relaxed">
            Nace como un lugar donde escribir y compartir experiencias también funciona como un acto terapéutico.
            A veces cuesta hablar de lo que nos pasa con alguien cercano o acudir a un profesional; por eso
            queremos un espacio seguro donde expresar lo que sientes sea un primer paso para sentirte acompañado
            y escuchado.
          </p>
        </Sticky>

        <div className="tw:grid tw:gap-8 tw:sm:grid-cols-2">
          <Sticky tag="deportes" tilt={0.8} title="Misión">
            <p className="tw:m-0 tw:leading-relaxed">
              Brindar un entorno seguro y accesible donde cualquier persona pueda expresar sus ideas, recibir
              apoyo y colaborar con otros, usando la escritura como herramienta de conexión y crecimiento personal.
            </p>
          </Sticky>
          <Sticky tag="relaciones amorosas" tilt={-0.8} title="Visión">
            <p className="tw:m-0 tw:leading-relaxed">
              Ser la plataforma de referencia para intercambiar ideas y notas en Latinoamérica: un espacio
              confiable para aprender, compartir y acompañarse.
            </p>
          </Sticky>
        </div>

        <Sticky tag="salud mental" tilt={0.4} title="Valores">
          <ul className="tw:m-0 tw:flex tw:list-none tw:flex-col tw:gap-2 tw:p-0">
            {values.map(([name, text]) => (
              <li key={name} className="tw:leading-relaxed">
                <strong>{name}:</strong> {text}
              </li>
            ))}
          </ul>
        </Sticky>
      </div>
    </div>
  </main>
);

export default AboutUs;
