package kz.cinemaview.backend.booking;

import jakarta.servlet.*;
import jakarta.servlet.http.HttpServletResponse;

import org.springframework.dao.TransientDataAccessException;
import org.springframework.http.*;
import org.springframework.stereotype.Component;
import org.springframework.transaction.CannotCreateTransactionException;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;

@Component
class NoCacheFilter implements Filter {
    public void doFilter(ServletRequest request, ServletResponse response, FilterChain chain)
            throws IOException, ServletException {
        ((HttpServletResponse) response).setHeader("Cache-Control", "no-store");
        chain.doFilter(request, response);
    }
}

@RestControllerAdvice
class ApiPolicy {
    @ExceptionHandler(ResponseStatusException.class)
    ProblemDetail failure(ResponseStatusException error) {
        return ProblemDetail.forStatusAndDetail(error.getStatusCode(), error.getReason());
    }

    @ExceptionHandler({TransientDataAccessException.class, CannotCreateTransactionException.class})
    ResponseEntity<ProblemDetail> busy() {
        return ResponseEntity.status(503)
                .header("Retry-After", "1")
                .body(
                        ProblemDetail.forStatusAndDetail(
                                HttpStatus.SERVICE_UNAVAILABLE, "RETRY_LATER"));
    }
}
