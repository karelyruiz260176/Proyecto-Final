
function getToken(){
    const token = localStorage.getItem("token");
    return token;
}

function saveToken(token){
    localStorage.setItem("token", token);
}

function getUser(){
    const user = localStorage.getItem("user");
    if (!user) {
        return null;
    }
    try {
        return JSON.parse(user);
    } catch {
        localStorage.removeItem("user");
        return null;
    }
}

function saveUser(user){
    localStorage.setItem("user", JSON.stringify(user));
}

function logout(){
    localStorage.removeItem("token");
    localStorage.removeItem("user");
}

export {
    getToken,
    saveToken,
    getUser,
    saveUser,
    logout
}

