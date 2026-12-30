import React from 'react'
import App from './App.jsx'
import {createRoot} from 'react-dom/client'
import './styles/style.css'
import './styles/register.css'
import Access from './auth/Access.jsx'
import {Feedback} from './components/Feedback.jsx'

createRoot(document.getElementById('root')).render(<Feedback><Access Menu={App}/></Feedback>)
