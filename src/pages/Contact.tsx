import { Link } from 'react-router'

export default function Contact() {
  return (
    <main>
      <h1>Contact Us</h1>
      <Link to="/contact/inquiry">Send an inquiry</Link>
    </main>
  );
}
