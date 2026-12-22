import { Link } from "react-router-dom";
import SitePage from "@/components/SitePage";

const DESCRIPTION =
  "Axym Labs is a small deep learning research group based in Darmstadt, Germany. It publishes papers, code, models, and data on learning methods, neuron simulation, and interpretability.";

const About = () => (
  <SitePage
    title="About Axym Labs"
    metaTitle="About | Axym Labs"
    description={DESCRIPTION}
    path="/about/"
    lead={
      <p>
        Axym Labs is a small deep learning research group based in Darmstadt, Germany. It is not a company or an institute but the name under which its
        members and collaborators publish their research and software.
      </p>
    }
  >
    <h2>What we worked on</h2>
    <p>
      We combine theoretical analysis, empirical evaluation, and implementation to develop new deep-learning methods and improve existing ones, with a
      mild preference for unconventional ideas when they offer a credible alternative to established approaches. Our work has covered continual
      learning, local learning, interpretability, the structure of data distributions, neuron simulation, task-agnostic pretraining, and scientific
      plotting. The individual projects are listed under <Link to="/work/">Work</Link>.
    </p>

    <h2>How we publish</h2>
    <p>
      Each project gets a page on this site with its main figure, a summary, its links, and a citation. Papers go to arXiv, code to{" "}
      <a href="https://github.com/Axym-Labs">GitHub</a>, and models and datasets to <a href="https://huggingface.co/Axym-Labs">Hugging Face</a>, so that
      others can reproduce the results and extend the methods. Shorter results appear as <Link to="/#updates">research updates</Link>.
    </p>

    <h2>People</h2>
    <h3>Members</h3>
    <ul>
      <li>
        Davide Wiest · <a href="mailto:dw@axym.org">dw@axym.org</a> · <a href="https://davidewiest.com">davidewiest.com</a>
      </li>
      <li>
        Jonathan Schäfer · <a href="https://github.com/Jonathan-Schaefer-git">GitHub</a>
      </li>
      <li>Ahanaf Hasan Ariq</li>
    </ul>
    <h3>Other collaborators</h3>
    <ul>
      <li>Abdul Monaf Chowdhury</li>
    </ul>
    <p>
      For questions, collaboration, or a paper's correspondence address, see <Link to="/contact/">Contact</Link>.
    </p>
  </SitePage>
);

export default About;
