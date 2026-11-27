using Microsoft.AspNetCore.Components.Web;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.VisualStudio.Web.CodeGenerators.Mvc.Templates.BlazorIdentity.Pages;
using RapidResuce.Context;
using RapidResuce.Enums;
using RapidResuce.Models;

namespace RapidResuce.Controllers
{
    public class LoginController : Controller
    {
        private readonly ApplicationDbContext _context;
        private readonly IConfiguration _configuration;

        public LoginController(ApplicationDbContext context, IConfiguration configuration)
        {
            _context = context;
            _configuration = configuration;
        }
        public IActionResult Index()
        {
            ViewBag.error = "";
            ViewBag.GoogleClientId = _configuration["GoogleAuth:ClientId"];


            if (Session.UserId != 0 && Session.Role == UserRole.Patient)
                return RedirectToAction("Index", "Home");

            if (Session.UserId != 0 && Session.Role != UserRole.Patient)
                return RedirectToAction("Index", "admin");

            return View();
        }

        [HttpPost]
        public IActionResult Login(User user)
        {
            try
            {
                if (Session.UserId != 0)
                    return RedirectToAction("Index", "admin");

                var userByPassword = _context.Users.Where(x => x.Email.Equals(user.Email) && x.Password.Equals(user.Password)).FirstOrDefault();
                if (userByPassword is null)
                {
                    ViewBag.error = "Incorrect Password or Username";
                    ViewBag.GoogleClientId = _configuration["GoogleAuth:ClientId"];
                    return View("Index");
                }
                Session.UserId = userByPassword.Id;
                Session.Name = $"{userByPassword.FirstName} {userByPassword.LastName}";
                Session.Role = userByPassword.Role;
                Session.Email = userByPassword.Email;
                Session.Image = userByPassword.Image;

                if (userByPassword.Role == UserRole.Patient)
                    return RedirectToAction("Index", "Home");

                return RedirectToAction("Index", "admin");

            }
            catch (Exception ex)
            {

                throw;
            }
        }

        public IActionResult Logout()
        {
            HttpContext.Session.Clear();
            return RedirectToAction("Index", "Home");
        }

        [HttpPost]
        public IActionResult LoginJson(string email, string password)
        {
            try
            {
                if (string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(password))
                    return Json(new { Success = false, Message = "Email and password are required" });

                var userByPassword = _context.Users.FirstOrDefault(x => x.Email.Equals(email) && x.Password.Equals(password));
                if (userByPassword is null)
                    return Json(new { Success = false, Message = "Incorrect Password or Username" });

                Session.UserId = userByPassword.Id;
                Session.Name = $"{userByPassword.FirstName} {userByPassword.LastName}";
                Session.Role = userByPassword.Role;
                Session.Email = userByPassword.Email;
                Session.Image = userByPassword.Image;

                return Json(new { Success = true, UserId = userByPassword.Id, Role = userByPassword.Role.ToString() });
            }
            catch (Exception)
            {
                return Json(new { Success = false, Message = "Login failed" });
            }
        }

        [HttpPost]
        public IActionResult RegisterJson(User user)
        {
            try
            {
                user.Role = UserRole.Patient;
                user.Image = "user/img/logos/amblogo.png";
                ModelState.Remove("Image");
                ModelState.Remove("Role");

                if (!ModelState.IsValid)
                {
                    var errors = ModelState.Values.SelectMany(v => v.Errors).Select(e => e.ErrorMessage).ToList();
                    return Json(new { Success = false, Message = string.Join(", ", errors) });
                }

                if (_context.Users.Any(u => u.Email.ToLower() == user.Email.ToLower()))
                    return Json(new { Success = false, Message = "This Email Address Already Exists" });

                user.CreatedDate = DateTime.Now;
                _context.Users.Add(user);
                _context.SaveChanges();

                Session.UserId = user.Id;
                Session.Name = $"{user.FirstName} {user.LastName}";
                Session.Role = user.Role;
                Session.Email = user.Email;
                Session.Image = user.Image;

                return Json(new { Success = true, UserId = user.Id, Role = user.Role.ToString() });
            }
            catch (Exception ex)
            {
                return Json(new { Success = false, Message = ex.Message });
            }
        }

        [HttpPost]
        public async Task<IActionResult> GoogleSignIn(string idToken)
        {
            try
            {
                if (string.IsNullOrWhiteSpace(idToken))
                    return Json(new { Success = false, Message = "Google sign-in failed" });

                var clientId = _configuration["GoogleAuth:ClientId"];
                if (string.IsNullOrWhiteSpace(clientId))
                    return Json(new { Success = false, Message = "Google sign-in is not configured" });

                using var http = new HttpClient();
                var googleResponse = await http.PostAsync(
                    "https://oauth2.googleapis.com/tokeninfo",
                    new FormUrlEncodedContent(new Dictionary<string, string> { { "id_token", idToken } }));

                if (!googleResponse.IsSuccessStatusCode)
                    return Json(new { Success = false, Message = "Invalid Google sign-in" });

                var payload = Newtonsoft.Json.Linq.JObject.Parse(await googleResponse.Content.ReadAsStringAsync());
                if ((string)payload["aud"] != clientId)
                    return Json(new { Success = false, Message = "Invalid Google client" });

                var emailVerified = payload["email_verified"]?.ToString();
                if (!string.Equals(emailVerified, "true", StringComparison.OrdinalIgnoreCase))
                    return Json(new { Success = false, Message = "Google email is not verified" });

                var email = (string)payload["email"];
                if (string.IsNullOrWhiteSpace(email))
                    return Json(new { Success = false, Message = "Google email not found" });

                var user = _context.Users.FirstOrDefault(x => x.Email.ToLower() == email.ToLower());
                if (user is null)
                {
                    var givenName = ((string)payload["given_name"] ?? "").Trim();
                    var familyName = ((string)payload["family_name"] ?? "").Trim();
                    if (string.IsNullOrWhiteSpace(givenName))
                        givenName = email.Split('@')[0];
                    if (string.IsNullOrWhiteSpace(familyName))
                        familyName = "User";
                    if (familyName.Length > 25)
                        familyName = familyName.Substring(0, 25);

                    user = new User
                    {
                        FirstName = givenName,
                        LastName = familyName,
                        Email = email,
                        Image = "user/img/logos/amblogo.png",
                        Phone = "03000000000",
                        Address = "Google Account",
                        Role = UserRole.Patient,
                        Password = Guid.NewGuid().ToString("N") + "Aa1!",
                        CreatedDate = DateTime.Now
                    };
                    _context.Users.Add(user);
                    _context.SaveChanges();
                }

                Session.UserId = user.Id;
                Session.Name = $"{user.FirstName} {user.LastName}";
                Session.Role = user.Role;
                Session.Email = user.Email;
                Session.Image = user.Image;

                var redirect = user.Role == UserRole.Patient ? "/Home/Index" : "/Admin/Index";
                return Json(new { Success = true, UserId = user.Id, Role = user.Role.ToString(), Redirect = redirect });
            }
            catch (Exception)
            {
                return Json(new { Success = false, Message = "Google sign-in failed" });
            }
        }
    }
}
