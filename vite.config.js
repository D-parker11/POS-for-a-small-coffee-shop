import tailwind from '@tailwindcss/vite'
export default {
  plugins:[tailwind()],
  server:{
    watch:{ignored:['**/.coffee-data/**']},
    fs:{deny:['.env','.env.*','*.{crt,pem}','**/.git/**','**/.coffee-data/**']}
  }
}
